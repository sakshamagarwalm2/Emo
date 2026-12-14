import { NativeModules } from 'react-native';
import { initWhisper, WhisperContext } from 'whisper.rn';

const WHISPER_MODEL_FILENAME = 'ggml-tiny.bin';
const WHISPER_MODEL_URL =
  'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.bin';

interface ModelNativeBridge {
  getModelPath?: (filename: string) => Promise<string | null>;
  downloadModel?: (url: string, filename: string) => Promise<string>;
}

const NativeBridge: ModelNativeBridge | undefined = NativeModules.DeskPanelModule;

/**
 * WhisperService: On-device multilingual OpenAI Whisper (whisper.cpp via whisper.rn)
 * supporting Indian English, Hinglish, and Hindi offline without any cloud APIs.
 */
export class WhisperService {
  private static instance: WhisperService;
  private context: WhisperContext | null = null;
  private initPromise: Promise<WhisperContext | null> | null = null;

  public static getInstance(): WhisperService {
    if (!WhisperService.instance) {
      WhisperService.instance = new WhisperService();
    }
    return WhisperService.instance;
  }

  public async ensureModelReady(autoDownload: boolean = true): Promise<WhisperContext | null> {
    if (this.context) return this.context;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        let modelPath = await NativeBridge?.getModelPath?.(WHISPER_MODEL_FILENAME);
        if (!modelPath && autoDownload && NativeBridge?.downloadModel) {
          try {
            modelPath = await NativeBridge.downloadModel(WHISPER_MODEL_URL, WHISPER_MODEL_FILENAME);
          } catch (err) {
            console.warn('[EMO Whisper] Model download failed:', err);
          }
        }
        if (!modelPath) return null;

        this.context = await initWhisper({
          filePath: modelPath,
          useGpu: false,
        });
        console.log('[EMO Whisper] whisper.rn context ready:', modelPath);
        return this.context;
      } catch (err) {
        console.warn('[EMO Whisper] Failed to initialize whisper.rn:', err);
        return null;
      } finally {
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  public async transcribeAudioFile(wavPath: string): Promise<string> {
    const ctx = await this.ensureModelReady(true);
    if (!ctx) return '';

    try {
      const { promise } = ctx.transcribe(wavPath, {
        language: 'auto',
        maxThreads: 4,
        prompt: 'Hello Emo, OK Emo, Indian English, Hindi, Hinglish',
      });
      const res = await promise;
      const text = (res.result || '').replace(/\[.*?\]/g, '').trim();
      console.log('[EMO Whisper] Transcribed:', text);
      return text;
    } catch (err) {
      console.warn('[EMO Whisper] Transcription failed:', err);
      return '';
    }
  }
}
