import { create } from 'zustand';

export type EmoEmotion =
  | 'idle'
  | 'thinking'
  | 'alert'
  | 'happy'
  | 'error'
  | 'stressed'
  | 'irritated'
  | 'ignoring'
  | 'concerned';

export type EmoMode = 'standby' | 'active' | 'chat';
export type SurfaceView = 'eyes' | 'panel' | 'wifi';
export type DeskRoute = 'usb' | 'wifi' | 'none';

export interface PairedPc {
  id: string;
  name: string;
  active: boolean;
  icon?: string;
  color?: string;
}

export interface DeskTelemetry {
  cpu?: number;
  ram?: number;
  gpu?: number;
  activeSessions: number;
  pendingApprovals: number;
  lastEvent?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'emo';
  text: string;
  emotion?: EmoEmotion;
  timestamp: string;
}

export interface AgentNotification {
  agentId: string;
  status: 'idle' | 'working' | 'waiting_for_input' | 'done' | 'error';
  message: string;
  requiresUserAction?: boolean;
  timestamp: string;
}

let autoResetTimer: ReturnType<typeof setTimeout> | null = null;
const IDLE_RESET_DELAY_MS = 3200;

interface EmoStoreState {
  mode: EmoMode;
  surfaceView: SurfaceView;
  deskRoute: DeskRoute;
  pairedPcs: PairedPc[];
  deskTelemetry: DeskTelemetry;
  emotion: EmoEmotion;
  activeNotifications: AgentNotification[];
  chatMessages: ChatMessage[];
  isLLMBusy: boolean;
  isActiveListening: boolean;
  eyeScale: number;
  currentCaption: string | null;

  // Actions
  setMode: (mode: EmoMode) => void;
  setSurfaceView: (view: SurfaceView) => void;
  setDeskConnection: (route: DeskRoute, pairedPcs: PairedPc[]) => void;
  setDeskTelemetry: (telemetry: Partial<DeskTelemetry>) => void;
  setActiveListening: (active: boolean) => void;
  setEmotion: (emotion: EmoEmotion, autoReset?: boolean, customPhrase?: string) => void;
  setCaption: (caption: string | null) => void;
  setEyeScale: (scale: number) => void;
  addNotification: (notification: AgentNotification) => void;
  clearNotification: (agentId: string) => void;
  addChatMessage: (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => void;
  clearChat: () => void;
  setLLMBusy: (busy: boolean) => void;
  resetIgnoredTimer: () => void;
}

export const useEmoStore = create<EmoStoreState>((set, get) => ({
  mode: 'standby',
  surfaceView: 'eyes',
  deskRoute: 'none',
  pairedPcs: [],
  deskTelemetry: {
    activeSessions: 0,
    pendingApprovals: 0,
  },
  emotion: 'idle',
  activeNotifications: [],
  currentCaption: null,
  chatMessages: [
    {
      id: 'welcome-0',
      sender: 'emo',
      text: "Hi! I'm EMO, your desk companion. Talk to me anytime!",
      emotion: 'happy',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ],
  isLLMBusy: false,
  isActiveListening: false,
  eyeScale: 1.0,

  setMode: (mode) => set({ mode }),
  setSurfaceView: (surfaceView) => set({ surfaceView }),
  setDeskConnection: (deskRoute, pairedPcs) => set({ deskRoute, pairedPcs }),
  setDeskTelemetry: (telemetry) =>
    set((state) => ({
      deskTelemetry: { ...state.deskTelemetry, ...telemetry },
    })),
  setActiveListening: (isActiveListening) => set({ isActiveListening }),

  setCaption: (currentCaption) => set({ currentCaption }),

  setEmotion: (emotion: EmoEmotion, autoReset: boolean = true) => {
    if (autoResetTimer) {
      clearTimeout(autoResetTimer);
      autoResetTimer = null;
    }

    set({ emotion, currentCaption: null });

    if (autoReset && emotion !== 'idle') {
      autoResetTimer = setTimeout(() => {
        set({ emotion: 'idle', currentCaption: null });
      }, IDLE_RESET_DELAY_MS);
    }
  },

  resetIgnoredTimer: () => {},

  setEyeScale: (eyeScale) => set({ eyeScale }),

  addNotification: (notification) => {
    let nextEmotion: EmoEmotion = 'idle';
    if (notification.status === 'working') nextEmotion = 'thinking';
    else if (notification.status === 'waiting_for_input' || notification.requiresUserAction)
      nextEmotion = 'alert';
    else if (notification.status === 'done') nextEmotion = 'happy';
    else if (notification.status === 'error') nextEmotion = 'error';

    const state = get();
    const existingFiltered = state.activeNotifications.filter(
      (n) => n.agentId !== notification.agentId
    );

    set({
      mode: 'active',
      activeNotifications: [notification, ...existingFiltered],
    });

    get().setEmotion(nextEmotion, true, notification.message);
  },

  clearNotification: (agentId) =>
    set((state) => {
      const remaining = state.activeNotifications.filter((n) => n.agentId !== agentId);
      return {
        activeNotifications: remaining,
        emotion: remaining.length === 0 ? 'idle' : state.emotion,
      };
    }),

  addChatMessage: (msg) => {
    set((state) => ({
      chatMessages: [
        ...state.chatMessages,
        {
          ...msg,
          id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ],
      mode: 'chat',
    }));

    if (msg.emotion) {
      get().setEmotion(msg.emotion, true, msg.text);
    }
  },

  clearChat: () => set({ chatMessages: [] }),

  setLLMBusy: (isLLMBusy) => {
    set({ isLLMBusy });
    if (isLLMBusy) {
      get().setEmotion('thinking', true);
    }
  },
}));
