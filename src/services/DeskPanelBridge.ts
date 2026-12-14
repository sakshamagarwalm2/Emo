import { NativeEventEmitter, NativeModules, EmitterSubscription } from 'react-native';
import { DeskRoute, PairedPc, useEmoStore } from '../state/useEmoStore';

interface DeskPanelNativeModule {
  bindStream: () => Promise<boolean>;
  getConnectionSummary: () => Promise<string>;
  openConnectionSettings: () => void;
  pastePairingLink: () => void;
  openBridgeSettings: () => void;
  setPanelVisible: (visible: boolean) => void;
  navigatePanelBack: () => Promise<boolean>;
}

const NativeDeskPanel: DeskPanelNativeModule | undefined = NativeModules.DeskPanelModule;

interface StreamPayload {
  event: string;
  data: string;
}

/**
 * Bridges PhoneBox's native AgentLink / AgentStream SSE connection into EMO's
 * global Zustand store so EMO's eyes, captions, and toast alerts react to desktop
 * agent telemetry, notifications, and AI coding session prompts in real time.
 */
export class DeskPanelBridge {
  private static instance: DeskPanelBridge;
  private subscription: EmitterSubscription | null = null;
  private slideSub: EmitterSubscription | null = null;
  private lastApprovalCount = 0;
  private lastActiveSessionIds = new Set<string>();

  public static getInstance(): DeskPanelBridge {
    if (!DeskPanelBridge.instance) {
      DeskPanelBridge.instance = new DeskPanelBridge();
    }
    return DeskPanelBridge.instance;
  }

  public async start(): Promise<void> {
    if (!NativeDeskPanel) return;

    await NativeDeskPanel.bindStream();
    await this.refreshConnectionSummary();

    if (!this.subscription) {
      const emitter = new NativeEventEmitter(NativeModules.DeskPanelModule);
      this.subscription = emitter.addListener('DeskPanelStreamEvent', (payload: StreamPayload) => {
        this.handleStreamEvent(payload.event, payload.data);
      });
      this.slideSub = emitter.addListener('DeskPanelSlideToEmo', () => {
        useEmoStore.getState().setSurfaceView('eyes');
      });
    }
  }

  public stop(): void {
    this.subscription?.remove();
    this.subscription = null;
    this.slideSub?.remove();
    this.slideSub = null;
  }

  public setPanelVisible(visible: boolean): void {
    NativeDeskPanel?.setPanelVisible(visible);
  }

  public openConnectionSettings(): void {
    NativeDeskPanel?.openConnectionSettings();
  }

  public pastePairingLink(): void {
    NativeDeskPanel?.pastePairingLink();
  }

  public openBridgeSettings(): void {
    NativeDeskPanel?.openBridgeSettings();
  }

  public async navigatePanelBack(): Promise<boolean> {
    if (!NativeDeskPanel) return false;
    return NativeDeskPanel.navigatePanelBack();
  }

  public async refreshConnectionSummary(): Promise<void> {
    if (!NativeDeskPanel) return;
    try {
      const raw = await NativeDeskPanel.getConnectionSummary();
      const parsed = JSON.parse(raw) as { route?: string; pcs?: PairedPc[] };
      const route: DeskRoute =
        parsed.route === 'usb' || parsed.route === 'wifi' ? parsed.route : 'none';
      useEmoStore.getState().setDeskConnection(route, Array.isArray(parsed.pcs) ? parsed.pcs : []);
    } catch {
      // Ignore malformed native summary
    }
  }

  public handleStreamEvent(event: string, rawData: string): void {
    const store = useEmoStore.getState();

    if (event === 'open') {
      try {
        const parsed = JSON.parse(rawData) as { route?: string };
        const route: DeskRoute =
          parsed.route === 'usb' || parsed.route === 'wifi' ? parsed.route : 'wifi';
        store.setDeskConnection(route, store.pairedPcs);
      } catch {
        store.setDeskConnection('wifi', store.pairedPcs);
      }
      this.refreshConnectionSummary();
      return;
    }

    if (event === 'close') {
      store.setDeskConnection('none', store.pairedPcs);
      return;
    }

    let data: Record<string, any>;
    try {
      data = JSON.parse(rawData);
    } catch {
      return;
    }

    if (event === 'state') {
      const approvals = Array.isArray(data.approvals) ? data.approvals : [];
      const sessions = Array.isArray(data.sessions) ? data.sessions : [];
      const activeSessions = sessions.filter(
        (s: any) => s && (s.state === 'working' || s.state === 'running' || s.busy === true)
      );
      const pc = data.pc && typeof data.pc === 'object' ? data.pc : data;
      const ramPct =
        typeof pc.ramUsedGb === 'number' && typeof pc.ramTotalGb === 'number' && pc.ramTotalGb > 0
          ? Math.round((pc.ramUsedGb / pc.ramTotalGb) * 100)
          : typeof pc.ram === 'number'
            ? Math.round(pc.ram)
            : store.deskTelemetry.ram;
      const gpuPct =
        pc.gpu && typeof pc.gpu.util === 'number'
          ? Math.round(pc.gpu.util)
          : typeof pc.gpu === 'number'
            ? Math.round(pc.gpu)
            : store.deskTelemetry.gpu;

      store.setDeskTelemetry({
        cpu: typeof pc.cpu === 'number' ? Math.round(pc.cpu) : store.deskTelemetry.cpu,
        ram: ramPct,
        gpu: gpuPct,
        activeSessions: activeSessions.length,
        pendingApprovals: approvals.length,
      });

      if (approvals.length > this.lastApprovalCount) {
        const latest = approvals[0] ?? {};
        store.addNotification({
          agentId: String(latest.tool || latest.agent || 'desktop-agent'),
          status: 'waiting_for_input',
          message: String(latest.title || latest.summary || 'Approval needed on desktop agent'),
          requiresUserAction: true,
          timestamp: new Date().toISOString(),
        });
      }
      this.lastApprovalCount = approvals.length;

      if (Array.isArray(data.events)) {
        for (const ev of data.events) {
          this.handleAgentSubEvent(ev);
        }
      }
      return;
    }

    if (event === 'work') {
      const sessions = Array.isArray(data.sessions) ? data.sessions : [];
      const currentActiveIds = new Set<string>();
      for (const s of sessions) {
        if (!s || !s.id) continue;
        const isWorking = s.state === 'working' || s.state === 'running' || s.busy === true;
        if (isWorking) currentActiveIds.add(String(s.id));
      }

      const newlyFinished = Array.from(this.lastActiveSessionIds).filter((id) => !currentActiveIds.has(id));
      const newlyStarted = Array.from(currentActiveIds).filter((id) => !this.lastActiveSessionIds.has(id));
      this.lastActiveSessionIds = currentActiveIds;

      store.setDeskTelemetry({ activeSessions: currentActiveIds.size });

      if (newlyStarted.length > 0 && store.emotion === 'idle') {
        store.setEmotion('thinking', true);
      } else if (newlyFinished.length > 0 && currentActiveIds.size === 0) {
        store.setEmotion('happy', true);
      }
      return;
    }

    if (event === 'event') {
      this.handleAgentSubEvent(data);
    }
  }

  private handleAgentSubEvent(ev: Record<string, any>): void {
    if (!ev || typeof ev !== 'object') return;
    const store = useEmoStore.getState();
    const kind = String(ev.kind || ev.type || '');
    const payload = ev.data && typeof ev.data === 'object' ? ev.data : ev;

    if (kind === 'notify') {
      const text = String(payload.text || payload.message || payload.title || 'Desktop notification');
      store.setDeskTelemetry({ lastEvent: text });
    } else if (kind === 'ask') {
      const text = String(payload.text || payload.title || 'Permission requested by AI session');
      store.setDeskTelemetry({ lastEvent: text, pendingApprovals: store.deskTelemetry.pendingApprovals + 1 });
    } else if (kind === 'goto' && typeof payload.page === 'string') {
      store.setDeskTelemetry({ lastEvent: `Page -> ${payload.page}` });
    }
  }
}
