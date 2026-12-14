import { NativeEventEmitter, NativeModules, EmitterSubscription } from 'react-native';
import {
  DeskRoute,
  PairedPc,
  PhoneMediaState,
  useStandbyStore,
  WeatherForecast,
} from '../state/useStandbyStore';
import { PhotoSlideItem } from '../data/curatedMedia';

interface DeskPanelNativeModule {
  bindStream: () => Promise<boolean>;
  getConnectionSummary: () => Promise<string>;
  getWifiState: () => Promise<string>;
  scanWifiComputers: () => Promise<string>;
  selectWifiComputer: (id: string, foundHost: string | null) => Promise<boolean>;
  forgetWifiComputer: (id: string) => Promise<boolean>;
  pairWithLink: (rawUrl: string) => Promise<boolean>;
  wakeWifiComputer: (id: string) => Promise<boolean>;
  getClipboardText: () => Promise<string>;
  openConnectionSettings: () => void;
  pastePairingLink: () => void;
  openBridgeSettings: () => void;
  setPanelVisible: (visible: boolean) => void;
  navigatePanelBack: () => Promise<boolean>;

  getDeviceStatus: () => Promise<string>;
  getPhoneMediaSnapshot: () => Promise<string>;
  controlPhoneMedia: (action: string) => Promise<boolean>;
  fetchApproxLocation: () => Promise<string>;
  fetchWeather: (lat: number, lon: number, unit: string) => Promise<string>;
  listSavedPhotos: () => Promise<string>;
  deleteSavedPhoto: (uri: string) => Promise<boolean>;
  downloadWallpaper: (url: string, nameHint: string) => Promise<string>;
  pickLocalPhotos: () => Promise<string>;
}

const NativeDeskPanel: DeskPanelNativeModule | undefined = NativeModules.DeskPanelModule;

export interface WifiComputerEntry {
  id: string;
  name: string;
  active: boolean;
  paired: boolean;
  host?: string;
  foundHost?: string | null;
  hosts?: string[];
  port?: number;
  hasMacs?: boolean;
  check?: string;
  icon?: string;
  color?: string;
}

export interface WifiStateSnapshot {
  route: DeskRoute;
  usbConnected: boolean;
  activeId?: string | null;
  pcs: WifiComputerEntry[];
}

interface StreamPayload {
  event: string;
  data: string;
}

/**
 * Bridges PhoneBox desktop telemetry (Windows / Mac Mini), Android hardware sensors,
 * phone media playback, Open-Meteo daylight/weather, and local/Pinterest photo slides.
 */
export class DeskPanelBridge {
  private static instance: DeskPanelBridge;
  private subscription: EmitterSubscription | null = null;
  private slideSub: EmitterSubscription | null = null;
  private wifiTabSub: EmitterSubscription | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private weatherTimer: ReturnType<typeof setInterval> | null = null;

  public static getInstance(): DeskPanelBridge {
    if (!DeskPanelBridge.instance) {
      DeskPanelBridge.instance = new DeskPanelBridge();
    }
    return DeskPanelBridge.instance;
  }

  public async start(): Promise<void> {
    if (!NativeDeskPanel) return;

    await NativeDeskPanel.bindStream();
    await Promise.all([
      this.refreshConnectionSummary(),
      this.refreshDeviceAndMedia(),
      this.refreshWeather(),
      this.refreshCustomPhotos(),
    ]);

    if (!this.subscription) {
      const emitter = new NativeEventEmitter(NativeModules.DeskPanelModule);
      this.subscription = emitter.addListener('DeskPanelStreamEvent', (payload: StreamPayload) => {
        this.handleStreamEvent(payload.event, payload.data);
      });
      this.slideSub = emitter.addListener('DeskPanelSlideToEmo', () => {
        useStandbyStore.getState().setActiveCategory('dashboards');
      });
      this.wifiTabSub = emitter.addListener('DeskPanelOpenWifiTab', () => {
        useStandbyStore.getState().setActiveCategory('wifi');
      });
    }

    if (!this.pollTimer) {
      this.pollTimer = setInterval(() => {
        this.refreshDeviceAndMedia();
      }, 4000);
    }
    if (!this.weatherTimer) {
      this.weatherTimer = setInterval(() => {
        this.refreshWeather();
      }, 10 * 60_000);
    }
  }

  public stop(): void {
    this.subscription?.remove();
    this.subscription = null;
    this.slideSub?.remove();
    this.slideSub = null;
    this.wifiTabSub?.remove();
    this.wifiTabSub = null;
    if (this.pollTimer) clearInterval(this.pollTimer);
    if (this.weatherTimer) clearInterval(this.weatherTimer);
    this.pollTimer = null;
    this.weatherTimer = null;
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

  public async refreshDeviceAndMedia(): Promise<void> {
    if (!NativeDeskPanel) return;
    const store = useStandbyStore.getState();
    try {
      const rawBat = await NativeDeskPanel.getDeviceStatus();
      const b = JSON.parse(rawBat) as { level?: number; plugged?: boolean; watts?: number | null };
      store.setBattery({
        level: typeof b.level === 'number' ? b.level : 100,
        plugged: !!b.plugged,
        watts: typeof b.watts === 'number' ? b.watts : null,
      });
    } catch {
      // ignore
    }

    try {
      const rawMedia = await NativeDeskPanel.getPhoneMediaSnapshot();
      if (!rawMedia || rawMedia === 'null') {
        store.setPhoneMedia(null);
      } else {
        const m = JSON.parse(rawMedia) as PhoneMediaState;
        store.setPhoneMedia(m?.title ? m : null);
      }
    } catch {
      // ignore
    }
  }

  public async controlPhoneMedia(action: 'playPause' | 'next' | 'prev'): Promise<void> {
    if (!NativeDeskPanel?.controlPhoneMedia) return;
    await NativeDeskPanel.controlPhoneMedia(action);
    setTimeout(() => this.refreshDeviceAndMedia(), 300);
  }

  public async refreshWeather(lat?: number, lon?: number, cityLabel?: string): Promise<void> {
    if (!NativeDeskPanel?.fetchWeather) return;
    let resolvedLat = lat ?? 28.6139;
    let resolvedLon = lon ?? 77.2090;
    let resolvedCity = cityLabel ?? 'Local';
    if (lat == null || lon == null) {
      try {
        const locRaw = await NativeDeskPanel.fetchApproxLocation?.();
        if (locRaw && locRaw !== 'null') {
          const loc = JSON.parse(locRaw) as {
            success?: boolean;
            latitude?: number;
            longitude?: number;
            city?: string;
          };
          if (loc.success && typeof loc.latitude === 'number' && typeof loc.longitude === 'number') {
            resolvedLat = loc.latitude;
            resolvedLon = loc.longitude;
            if (loc.city) resolvedCity = loc.city;
          }
        }
      } catch {
        // Use IST default coordinates
      }
    }
    try {
      const raw = await NativeDeskPanel.fetchWeather(resolvedLat, resolvedLon, 'celsius');
      const d = JSON.parse(raw) as Record<string, any>;
      const cur = d.current || {};
      const daily = d.daily || {};
      const hr = d.hourly || {};
      const hourly: WeatherForecast['hourly'] = [];
      if (Array.isArray(hr.time)) {
        for (let i = 0; i < Math.min(6, hr.time.length); i++) {
          hourly.push({
            time: String(hr.time[i]).slice(11, 16),
            tempC: Number(hr.temperature_2m?.[i] ?? 0),
            code: Number(hr.weather_code?.[i] ?? 0),
            isDay: hr.is_day?.[i] !== 0,
          });
        }
      }
      useStandbyStore.getState().setWeather({
        tempC: Number(cur.temperature_2m ?? 0),
        apparentC: Number(cur.apparent_temperature ?? cur.temperature_2m ?? 0),
        code: Number(cur.weather_code ?? 0),
        isDay: cur.is_day !== 0,
        humidity: Number(cur.relative_humidity_2m ?? 0),
        maxC: Number(daily.temperature_2m_max?.[0] ?? cur.temperature_2m ?? 0),
        minC: Number(daily.temperature_2m_min?.[0] ?? cur.temperature_2m ?? 0),
        sunriseIso: daily.sunrise?.[0],
        sunsetIso: daily.sunset?.[0],
        hourly,
        cityLabel: resolvedCity,
        lat: resolvedLat,
        lon: resolvedLon,
      });
    } catch {
      // Keep prior forecast if offline
    }
  }

  public async refreshCustomPhotos(): Promise<PhotoSlideItem[]> {
    if (!NativeDeskPanel?.listSavedPhotos) return [];
    try {
      const raw = await NativeDeskPanel.listSavedPhotos();
      const uris = JSON.parse(raw) as string[];
      const items: PhotoSlideItem[] = Array.isArray(uris)
        ? uris.map((uri, idx) => ({
            id: `custom-${idx}-${uri.slice(-10)}`,
            title: 'Custom Slide',
            subtitle: 'Saved photo',
            uri,
            isCustom: true,
          }))
        : [];
      useStandbyStore.getState().setCustomPhotos(items);
      return items;
    } catch {
      return [];
    }
  }

  public async pickLocalPhotos(): Promise<PhotoSlideItem[]> {
    if (!NativeDeskPanel?.pickLocalPhotos) return [];
    await NativeDeskPanel.pickLocalPhotos();
    return this.refreshCustomPhotos();
  }

  public async downloadWallpaper(url: string, label = 'Custom'): Promise<PhotoSlideItem[]> {
    if (!NativeDeskPanel?.downloadWallpaper) return [];
    await NativeDeskPanel.downloadWallpaper(url, label);
    return this.refreshCustomPhotos();
  }

  public async deleteSavedPhoto(uri: string): Promise<PhotoSlideItem[]> {
    if (!NativeDeskPanel?.deleteSavedPhoto) return [];
    await NativeDeskPanel.deleteSavedPhoto(uri);
    return this.refreshCustomPhotos();
  }

  public async getWifiState(): Promise<WifiStateSnapshot> {
    if (!NativeDeskPanel?.getWifiState) {
      return { route: 'none', usbConnected: false, pcs: [] };
    }
    const raw = await NativeDeskPanel.getWifiState();
    const parsed = JSON.parse(raw) as WifiStateSnapshot;
    return {
      route: parsed.route === 'usb' || parsed.route === 'wifi' ? parsed.route : 'none',
      usbConnected: !!parsed.usbConnected,
      activeId: parsed.activeId ?? null,
      pcs: Array.isArray(parsed.pcs) ? parsed.pcs.map((p) => ({ ...p, paired: true })) : [],
    };
  }

  public async scanWifiComputers(): Promise<WifiComputerEntry[]> {
    if (!NativeDeskPanel?.scanWifiComputers) return [];
    const raw = await NativeDeskPanel.scanWifiComputers();
    const parsed = JSON.parse(raw) as WifiComputerEntry[];
    return Array.isArray(parsed) ? parsed : [];
  }

  public async selectWifiComputer(id: string, foundHost: string | null = null): Promise<boolean> {
    if (!NativeDeskPanel?.selectWifiComputer) return false;
    const ok = await NativeDeskPanel.selectWifiComputer(id, foundHost);
    if (ok) await this.refreshConnectionSummary();
    return ok;
  }

  public async forgetWifiComputer(id: string): Promise<boolean> {
    if (!NativeDeskPanel?.forgetWifiComputer) return false;
    const ok = await NativeDeskPanel.forgetWifiComputer(id);
    if (ok) await this.refreshConnectionSummary();
    return ok;
  }

  public async pairWithLink(rawUrl: string): Promise<boolean> {
    if (!NativeDeskPanel?.pairWithLink) return false;
    const ok = await NativeDeskPanel.pairWithLink(rawUrl);
    if (ok) await this.refreshConnectionSummary();
    return ok;
  }

  public async wakeWifiComputer(id: string): Promise<boolean> {
    if (!NativeDeskPanel?.wakeWifiComputer) return false;
    return NativeDeskPanel.wakeWifiComputer(id);
  }

  public async getClipboardText(): Promise<string> {
    if (!NativeDeskPanel?.getClipboardText) return '';
    return NativeDeskPanel.getClipboardText();
  }

  public async refreshConnectionSummary(): Promise<void> {
    if (!NativeDeskPanel) return;
    try {
      const raw = await NativeDeskPanel.getConnectionSummary();
      const parsed = JSON.parse(raw) as { route?: string; pcs?: PairedPc[] };
      const route: DeskRoute =
        parsed.route === 'usb' || parsed.route === 'wifi' ? parsed.route : 'none';
      useStandbyStore
        .getState()
        .setDeskConnection(route, Array.isArray(parsed.pcs) ? parsed.pcs : []);
    } catch {
      // ignore
    }
  }

  public handleStreamEvent(event: string, rawData: string): void {
    const store = useStandbyStore.getState();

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
      const pc = data.pc;
      const gpus = Array.isArray(pc?.gpus) ? pc.gpus : pc?.gpu ? [pc.gpu] : [];
      const media = data.media;
      store.setDeskTelemetry({
        host: typeof data.host === 'string' ? data.host : undefined,
        cpu: typeof pc?.cpu === 'number' ? pc.cpu : undefined,
        cpuTemp: typeof pc?.cpuTemp === 'number' ? pc.cpuTemp : null,
        cpuName: typeof pc?.cpuName === 'string' ? pc.cpuName : undefined,
        gpuTemp: typeof gpus[0]?.temp === 'number' ? gpus[0].temp : null,
        gpuName: typeof gpus[0]?.name === 'string' ? gpus[0].name : undefined,
        igpuTemp: typeof gpus[1]?.temp === 'number' ? gpus[1].temp : null,
        ramUsedGb: typeof pc?.ramUsedGb === 'number' ? pc.ramUsedGb : undefined,
        ramTotalGb: typeof pc?.ramTotalGb === 'number' ? pc.ramTotalGb : undefined,
        netDownBps: typeof pc?.netDownBps === 'number' ? pc.netDownBps : undefined,
        netUpBps: typeof pc?.netUpBps === 'number' ? pc.netUpBps : undefined,
        mediaTitle: typeof media?.title === 'string' ? media.title : undefined,
        mediaArtist: typeof media?.artist === 'string' ? media.artist : undefined,
        mediaPlaying: media?.playing === true,
      });
    }
  }
}
