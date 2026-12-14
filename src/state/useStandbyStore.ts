import { create } from 'zustand';
import { CURATED_WALLPAPERS, MODE_CATEGORIES, ModeCategoryMeta, PhotoSlideItem, VIDEO_RADIOS, VibeChannel } from '../data/curatedMedia';

export type StandbyCategoryId = ModeCategoryMeta['id'];
export type DeskRoute = 'usb' | 'wifi' | 'none';
export type TemperatureUnit = 'celsius' | 'fahrenheit' | 'kelvin';
export type WeekStartDay = 'saturday' | 'sunday' | 'monday';
export type CustomizationTab = 'vibes' | 'radios' | 'clock' | 'fonts' | 'foreground' | 'options';

export interface PairedPc {
  id: string;
  name: string;
  active: boolean;
  icon?: string;
  color?: string;
}

export interface DeskTelemetry {
  host?: string;
  cpu?: number;
  cpuTemp?: number | null;
  cpuName?: string;
  gpuTemp?: number | null;
  gpuName?: string;
  igpuTemp?: number | null;
  ramUsedGb?: number;
  ramTotalGb?: number;
  netDownBps?: number;
  netUpBps?: number;
  mediaTitle?: string;
  mediaArtist?: string;
  mediaPlaying?: boolean;
}

export interface DeviceBatteryState {
  level: number;
  plugged: boolean;
  watts: number | null;
}

export interface PhoneMediaState {
  title?: string;
  artist?: string;
  playing?: boolean;
  artDataUri?: string;
}

export interface WeatherForecast {
  tempC: number;
  apparentC: number;
  code: number;
  isDay: boolean;
  humidity: number;
  maxC: number;
  minC: number;
  sunriseIso?: string;
  sunsetIso?: string;
  hourly: Array<{ time: string; tempC: number; code: number; isDay: boolean }>;
  cityLabel: string;
  lat?: number;
  lon?: number;
}

interface StandbyStoreState {
  activeCategory: StandbyCategoryId;
  subIndexByCategory: Record<StandbyCategoryId, number>;
  chromeVisible: boolean;
  overviewOpen: boolean;
  settingsOpen: boolean;
  customizationSheetTab: CustomizationTab | null;

  // Appearance & Clock Preferences
  hour12: boolean;
  showSeconds: boolean;
  tempUnit: TemperatureUnit;
  weekStart: WeekStartDay;
  clockFontId: string;
  foregroundHex: string;
  slideshowIntervalSec: number;
  nightModeEnabled: boolean;
  keepScreenAwake: boolean;

  // Media, Slides & Vibes State
  activeVibe: VibeChannel;
  customRadios: VibeChannel[];
  vibesMuted: boolean;
  vibesPlaying: boolean;
  vibesInteractions: boolean;
  customPhotos: PhotoSlideItem[];

  // Live Hardware, Weather & PhoneBox State
  deskRoute: DeskRoute;
  pairedPcs: PairedPc[];
  deskTelemetry: DeskTelemetry;
  battery: DeviceBatteryState;
  phoneMedia: PhoneMediaState | null;
  weather: WeatherForecast | null;

  // Actions
  setActiveCategory: (category: StandbyCategoryId) => void;
  setSubIndex: (category: StandbyCategoryId, idx: number) => void;
  stepCategory: (delta: -1 | 1) => void;
  stepSubIndex: (delta: -1 | 1) => void;
  setChromeVisible: (visible: boolean) => void;
  setOverviewOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  openCustomizationSheet: (tab: CustomizationTab | null) => void;

  setHour12: (on: boolean) => void;
  setShowSeconds: (on: boolean) => void;
  setTempUnit: (unit: TemperatureUnit) => void;
  setWeekStart: (day: WeekStartDay) => void;
  setClockFontId: (id: string) => void;
  setForegroundHex: (hex: string) => void;
  setSlideshowIntervalSec: (sec: number) => void;
  setNightModeEnabled: (on: boolean) => void;
  setKeepScreenAwake: (on: boolean) => void;

  setActiveVibe: (vibe: VibeChannel) => void;
  addCustomRadio: (vibe: VibeChannel) => void;
  setVibesMuted: (muted: boolean) => void;
  setVibesPlaying: (playing: boolean) => void;
  setVibesInteractions: (enabled: boolean) => void;
  setCustomPhotos: (items: PhotoSlideItem[]) => void;

  setDeskConnection: (route: DeskRoute, pairedPcs: PairedPc[]) => void;
  setDeskTelemetry: (partial: Partial<DeskTelemetry>) => void;
  setBattery: (battery: DeviceBatteryState) => void;
  setPhoneMedia: (media: PhoneMediaState | null) => void;
  setWeather: (weather: WeatherForecast | null) => void;
}

const initialSubIndices = MODE_CATEGORIES.reduce(
  (acc, item) => ({ ...acc, [item.id]: 0 }),
  {} as Record<StandbyCategoryId, number>
);

export const useStandbyStore = create<StandbyStoreState>((set, get) => ({
  activeCategory: 'duo',
  subIndexByCategory: initialSubIndices,
  chromeVisible: true,
  overviewOpen: false,
  settingsOpen: false,
  customizationSheetTab: null,

  hour12: true,
  showSeconds: true,
  tempUnit: 'celsius',
  weekStart: 'sunday',
  clockFontId: 'google-sans',
  foregroundHex: '#B49BF7',
  slideshowIntervalSec: 12,
  nightModeEnabled: false,
  keepScreenAwake: true,

  activeVibe: VIDEO_RADIOS[0],
  customRadios: [],
  vibesMuted: false,
  vibesPlaying: true,
  vibesInteractions: false,
  customPhotos: [],

  deskRoute: 'none',
  pairedPcs: [],
  deskTelemetry: {},
  battery: { level: 100, plugged: false, watts: null },
  phoneMedia: null,
  weather: null,

  setActiveCategory: (category) =>
    set({
      activeCategory: category,
      overviewOpen: false,
      customizationSheetTab: null,
    }),

  setSubIndex: (category, idx) => {
    const meta = MODE_CATEGORIES.find((m) => m.id === category);
    const max = (meta?.subCount ?? 1) - 1;
    const clamped = Math.max(0, Math.min(max, idx));
    set((s) => ({
      subIndexByCategory: { ...s.subIndexByCategory, [category]: clamped },
    }));
  },

  stepCategory: (delta) => {
    const idx = MODE_CATEGORIES.findIndex((m) => m.id === get().activeCategory);
    const nextIdx = Math.max(0, Math.min(MODE_CATEGORIES.length - 1, idx + delta));
    set({
      activeCategory: MODE_CATEGORIES[nextIdx].id,
      customizationSheetTab: null,
    });
  },

  stepSubIndex: (delta) => {
    const cat = get().activeCategory;
    const meta = MODE_CATEGORIES.find((m) => m.id === cat);
    const count = meta?.subCount ?? 1;
    if (count <= 1) return;
    const cur = get().subIndexByCategory[cat] ?? 0;
    const next = (cur + delta + count) % count;
    set((s) => ({
      subIndexByCategory: { ...s.subIndexByCategory, [cat]: next },
    }));
  },

  setChromeVisible: (chromeVisible) => set({ chromeVisible }),
  setOverviewOpen: (overviewOpen) => set({ overviewOpen, settingsOpen: false }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen, overviewOpen: false }),
  openCustomizationSheet: (customizationSheetTab) => set({ customizationSheetTab }),

  setHour12: (hour12) => set({ hour12 }),
  setShowSeconds: (showSeconds) => set({ showSeconds }),
  setTempUnit: (tempUnit) => set({ tempUnit }),
  setWeekStart: (weekStart) => set({ weekStart }),
  setClockFontId: (clockFontId) => set({ clockFontId }),
  setForegroundHex: (foregroundHex) => set({ foregroundHex }),
  setSlideshowIntervalSec: (slideshowIntervalSec) => set({ slideshowIntervalSec }),
  setNightModeEnabled: (nightModeEnabled) => set({ nightModeEnabled }),
  setKeepScreenAwake: (keepScreenAwake) => set({ keepScreenAwake }),

  setActiveVibe: (activeVibe) => set({ activeVibe, vibesPlaying: true }),
  addCustomRadio: (vibe) =>
    set((s) => ({
      customRadios: [vibe, ...s.customRadios.filter((r) => r.id !== vibe.id)],
      activeVibe: vibe,
      vibesPlaying: true,
    })),
  setVibesMuted: (vibesMuted) => set({ vibesMuted }),
  setVibesPlaying: (vibesPlaying) => set({ vibesPlaying }),
  setVibesInteractions: (vibesInteractions) => set({ vibesInteractions }),
  setCustomPhotos: (customPhotos) => set({ customPhotos }),

  setDeskConnection: (deskRoute, pairedPcs) => set({ deskRoute, pairedPcs }),
  setDeskTelemetry: (partial) =>
    set((s) => ({ deskTelemetry: { ...s.deskTelemetry, ...partial } })),
  setBattery: (battery) => set({ battery }),
  setPhoneMedia: (phoneMedia) => set({ phoneMedia }),
  setWeather: (weather) => set({ weather }),
}));

export function getAllSlides(): PhotoSlideItem[] {
  const custom = useStandbyStore.getState().customPhotos;
  return [...custom, ...CURATED_WALLPAPERS];
}

export function formatTemperature(celsius: number | null | undefined, unit: TemperatureUnit): string {
  if (celsius == null || !Number.isFinite(celsius)) return '--°';
  if (unit === 'fahrenheit') return `${Math.round((celsius * 9) / 5 + 32)}°F`;
  if (unit === 'kelvin') return `${Math.round(celsius + 273.15)}K`;
  return `${Math.round(celsius)}°C`;
}

export function formatClockParts(date: Date, hour12: boolean): {
  hh: string;
  mm: string;
  ss: string;
  period: string;
} {
  const h = date.getHours();
  const displayH = hour12 ? h % 12 || 12 : h;
  return {
    hh: hour12 ? String(displayH) : String(displayH).padStart(2, '0'),
    mm: String(date.getMinutes()).padStart(2, '0'),
    ss: String(date.getSeconds()).padStart(2, '0'),
    period: hour12 ? (h < 12 ? 'AM' : 'PM') : '',
  };
}
