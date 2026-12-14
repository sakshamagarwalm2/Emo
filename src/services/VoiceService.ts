import {
  Platform,
  PermissionsAndroid,
  NativeModules,
  NativeEventEmitter,
  EmitterSubscription,
} from 'react-native';
import { useEmoStore } from '../state/useEmoStore';
import { LocalLLMService } from './LocalLLMService';
import { WhisperService } from './WhisperService';

export type VoiceListenerCallback = (amplitude: number) => void;

interface WakeWordNativeModule {
  startWakeWord?: () => void;
  stopWakeWord?: () => void;
  resumeWakeWord?: () => void;
  triggerActiveListening?: () => void;
}

interface WakeWordPayload {
  type: 'state' | 'wake' | 'command' | 'audio_ready' | 'rms';
  active: boolean;
  text?: string;
}

const NativeDeskPanel: WakeWordNativeModule | undefined = NativeModules.DeskPanelModule;

/**
 * VoiceService coordinates silent Indian-English Vosk wake-word standby ("Hello Emo" / "OK Emo"),
 * hands captured utterances to multilingual Whisper (Indian English / Hinglish / Hindi),
 * and feeds the transcript to on-device llama.rn for EMO's eye reaction.
 */
export class VoiceService {
  private static instance: VoiceService;
  private isWakeWordEnabled: boolean = false;
  private listeners: Set<VoiceListenerCallback> = new Set();
  private wakeSub: EmitterSubscription | null = null;

  public static getInstance(): VoiceService {
    if (!VoiceService.instance) {
      VoiceService.instance = new VoiceService();
    }
    return VoiceService.instance;
  }

  public async requestMobilePermissions(): Promise<boolean> {
    if (Platform.OS !== 'android') return true;
    try {
      const granted = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        PermissionsAndroid.PERMISSIONS.CAMERA,
      ]);
      return granted[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] === PermissionsAndroid.RESULTS.GRANTED;
    } catch {
      return false;
    }
  }

  public startWakeWordStandby(callback: VoiceListenerCallback): () => void {
    this.listeners.add(callback);
    this.isWakeWordEnabled = true;

    if (NativeDeskPanel && !this.wakeSub) {
      const emitter = new NativeEventEmitter(NativeModules.DeskPanelModule);
      this.wakeSub = emitter.addListener('WakeWordEvent', (payload: WakeWordPayload) => {
        this.handleWakeWordEvent(payload);
      });
    }

    NativeDeskPanel?.startWakeWord?.();

    return () => {
      this.listeners.delete(callback);
      if (this.listeners.size === 0) {
        this.stopWakeWordStandby();
      }
    };
  }

  public stopWakeWordStandby(): void {
    this.isWakeWordEnabled = false;
    NativeDeskPanel?.stopWakeWord?.();
    this.wakeSub?.remove();
    this.wakeSub = null;
    useEmoStore.getState().setActiveListening(false);
    this.listeners.forEach((cb) => cb(0));
    this.listeners.clear();
  }

  public triggerActiveListening(): void {
    NativeDeskPanel?.triggerActiveListening?.();
  }

  public isStandbyEnabled(): boolean {
    return this.isWakeWordEnabled;
  }

  private async handleWakeWordEvent(payload: WakeWordPayload): Promise<void> {
    const store = useEmoStore.getState();

    if (payload.type === 'rms') {
      const amp = payload.text ? parseFloat(payload.text) : 0;
      const cleanAmp = Number.isFinite(amp) ? amp : 0;
      this.listeners.forEach((cb) => cb(cleanAmp));
      return;
    }

    if (payload.type === 'wake') {
      store.setActiveListening(true);
      store.setEmotion('alert', false);
      return;
    }

    if (payload.type === 'state') {
      store.setActiveListening(payload.active);
      if (!payload.active) {
        this.listeners.forEach((cb) => cb(0));
        if (store.emotion === 'alert') {
          store.setEmotion('idle', false);
        }
      }
      return;
    }

    if (payload.type === 'audio_ready' && payload.text) {
      store.setActiveListening(false);
      store.setEmotion('thinking', false);
      try {
        const transcript = await WhisperService.getInstance().transcribeAudioFile(payload.text);
        if (transcript) {
          this.handleSpokenCommand(transcript);
        } else {
          store.setEmotion('idle', false);
        }
      } finally {
        NativeDeskPanel?.resumeWakeWord?.();
      }
      return;
    }

    if (payload.type === 'command') {
      store.setActiveListening(false);
      this.listeners.forEach((cb) => cb(0));
      if (payload.text) {
        this.handleSpokenCommand(payload.text);
      }
    }
  }

  private handleSpokenCommand(text: string): void {
    const lower = text.toLowerCase();
    const store = useEmoStore.getState();

    if (lower.includes('panel') || lower.includes('dashboard') || lower.includes('phonebox')) {
      store.setSurfaceView('panel');
      store.setEmotion('happy', true);
      return;
    }

    if (lower.includes('eyes') || lower.includes('face') || lower.includes('companion')) {
      store.setSurfaceView('eyes');
      store.setEmotion('happy', true);
      return;
    }

    if (lower.includes('stop') || lower.includes('cancel') || lower.includes('quiet') || lower.includes('band')) {
      store.setEmotion('idle', false);
      return;
    }

    LocalLLMService.getInstance().reactToSpeech(text);
  }
}
