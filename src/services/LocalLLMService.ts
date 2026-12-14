import { NativeModules } from 'react-native';
import { initLlama, LlamaContext } from 'llama.rn';
import { EmoEmotion, useEmoStore } from '../state/useEmoStore';

export interface LocalAgentIntentResult {
  intent: 'greeting' | 'task_approval' | 'cancel' | 'status_check' | 'companion_chat' | 'unknown';
  summary: string;
  emotion: EmoEmotion;
}

const DEFAULT_MODEL_FILENAME = 'SmolLM2-360M-Instruct-Q4_K_M.gguf';
const DEFAULT_MODEL_URL =
  'https://huggingface.co/bartowski/SmolLM2-360M-Instruct-GGUF/resolve/main/SmolLM2-360M-Instruct-Q4_K_M.gguf';

interface ModelNativeBridge {
  getModelPath?: (filename: string) => Promise<string | null>;
  downloadModel?: (url: string, filename: string) => Promise<string>;
}

const NativeBridge: ModelNativeBridge | undefined = NativeModules.DeskPanelModule;

/**
 * LocalLLMService: On-device tiny GGUF LLM (llama.rn) that understands spoken user
 * speech and chooses an expressive desk-pet emotion reaction without any UI clutter.
 */
export class LocalLLMService {
  private static instance: LocalLLMService;
  private context: LlamaContext | null = null;
  private initPromise: Promise<LlamaContext | null> | null = null;
  private isDownloading = false;

  public static getInstance(): LocalLLMService {
    if (!LocalLLMService.instance) {
      LocalLLMService.instance = new LocalLLMService();
    }
    return LocalLLMService.instance;
  }

  /**
   * Ensures the GGUF model is downloaded in app storage and initialized via llama.rn.
   */
  public async ensureModelReady(autoDownload: boolean = true): Promise<LlamaContext | null> {
    if (this.context) return this.context;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        let modelPath = await NativeBridge?.getModelPath?.(DEFAULT_MODEL_FILENAME);
        if (!modelPath && autoDownload && !this.isDownloading && NativeBridge?.downloadModel) {
          this.isDownloading = true;
          try {
            modelPath = await NativeBridge.downloadModel(DEFAULT_MODEL_URL, DEFAULT_MODEL_FILENAME);
          } catch (err) {
            console.warn('[EMO LLM] GGUF background download failed:', err);
          } finally {
            this.isDownloading = false;
          }
        }
        if (!modelPath) return null;

        this.context = await initLlama({
          model: modelPath,
          n_ctx: 512,
          n_threads: 4,
          n_gpu_layers: 0,
        });
        console.log('[EMO LLM] llama.rn context ready:', modelPath);
        return this.context;
      } catch (err) {
        console.warn('[EMO LLM] Failed to initialize llama.rn:', err);
        return null;
      } finally {
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  /**
   * Analyzes what the user spoke after "Hello Emo" / "OK Emo" using on-device GGUF LLM
   * (with instant heuristic fallback while downloading) and reacts via EMO's eyes.
   */
  public async reactToSpeech(text: string): Promise<EmoEmotion> {
    const store = useEmoStore.getState();
    store.setLLMBusy(true);
    store.setEmotion('thinking', false);

    try {
      const ctx = await this.ensureModelReady(true);
      let emotion: EmoEmotion = this.heuristicEmotion(text);

      if (ctx) {
        const res = await ctx.completion({
          messages: [
            {
              role: 'system',
              content:
                'The user may speak English, Hindi, or Hinglish. Classify the emotional tone for a cute desk pet. Reply with ONLY ONE WORD from: happy, thinking, concerned, alert, idle.',
            },
            { role: 'user', content: text },
          ],
          n_predict: 8,
          temperature: 0.1,
          stop: ['\n', '.', ' '],
        });
        const raw = (res.text || '').trim().toLowerCase();
        if (raw.includes('happy')) emotion = 'happy';
        else if (raw.includes('think')) emotion = 'thinking';
        else if (raw.includes('concern') || raw.includes('sad')) emotion = 'concerned';
        else if (raw.includes('alert') || raw.includes('warn')) emotion = 'alert';
        else if (raw.includes('idle')) emotion = 'idle';
        console.log('[EMO LLM] Emotion:', emotion, 'raw:', raw);
      }

      store.setLLMBusy(false);
      store.setEmotion(emotion, true);
      return emotion;
    } catch (err) {
      console.warn('[EMO LLM] Completion error, using fallback:', err);
      const fallback = this.heuristicEmotion(text);
      store.setLLMBusy(false);
      store.setEmotion(fallback, true);
      return fallback;
    }
  }

  /**
   * Legacy helper kept compatible for existing test suites.
   */
  public async parseAgenticIntent(text: string): Promise<LocalAgentIntentResult> {
    const emotion = await this.reactToSpeech(text);
    const lower = text.toLowerCase();
    let intent: LocalAgentIntentResult['intent'] = 'companion_chat';
    if (lower.includes('hi') || lower.includes('hello') || lower.includes('hey')) intent = 'greeting';
    else if (lower.includes('approve') || lower.includes('yes')) intent = 'task_approval';
    else if (lower.includes('stop') || lower.includes('cancel')) intent = 'cancel';
    else if (lower.includes('status')) intent = 'status_check';
    return { intent, summary: '', emotion };
  }

  private heuristicEmotion(text: string): EmoEmotion {
    const lower = text.toLowerCase();
    if (lower.includes('sad') || lower.includes('tired') || lower.includes('bad') || lower.includes('sorry')) {
      return 'concerned';
    }
    if (lower.includes('why') || lower.includes('how') || lower.includes('what') || lower.includes('think')) {
      return 'thinking';
    }
    if (lower.includes('wow') || lower.includes('urgent') || lower.includes('alert') || lower.includes('help')) {
      return 'alert';
    }
    return 'happy';
  }
}
