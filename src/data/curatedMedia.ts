export interface PhotoSlideItem {
  id: string;
  title: string;
  subtitle: string;
  uri: string;
  isCustom?: boolean;
}

export interface VibeChannel {
  id: string;
  title: string;
  subtitle: string;
  kind: 'youtube' | 'audio';
  videoId?: string;
  audioPreset?: 'lofi' | 'white' | 'pink' | 'brown' | 'rain' | 'ocean';
  thumbColor: string;
  thumbUri?: string;
}

export interface QuoteItem {
  text: string;
  author: string;
}

export interface ModeCategoryMeta {
  id:
    | 'duo'
    | 'clocks'
    | 'photos'
    | 'tools'
    | 'dashboards'
    | 'media'
    | 'weather'
    | 'vibes'
    | 'pc_dock'
    | 'wifi';
  label: string;
  shortLabel: string;
  subCount: number;
}

export const MODE_CATEGORIES: ModeCategoryMeta[] = [
  { id: 'duo', label: 'Duo', shortLabel: 'Duo', subCount: 3 },
  { id: 'clocks', label: 'Digital/Analog Clocks', shortLabel: 'Clocks', subCount: 6 },
  { id: 'photos', label: 'Photo Slides', shortLabel: 'Photos', subCount: 2 },
  { id: 'tools', label: 'Tools', shortLabel: 'Tools', subCount: 4 },
  { id: 'dashboards', label: 'Dashboards', shortLabel: 'Dashboards', subCount: 3 },
  { id: 'media', label: 'Media Player', shortLabel: 'Media', subCount: 1 },
  { id: 'weather', label: 'Weather', shortLabel: 'Weather', subCount: 3 },
  { id: 'vibes', label: 'Relax & Inspire', shortLabel: 'Vibes', subCount: 2 },
  { id: 'pc_dock', label: 'PC Dock', shortLabel: 'PC Dock', subCount: 1 },
  { id: 'wifi', label: 'Wi-Fi', shortLabel: 'Wi-Fi', subCount: 1 },
];

export const CURATED_WALLPAPERS: PhotoSlideItem[] = [
  {
    id: 'star_trails',
    title: 'Night Sky Observatory',
    subtitle: 'Deep Milky Way landscape',
    uri: 'file:///android_asset/wallpapers/star_trails.jpg',
  },
  {
    id: 'cozy_city',
    title: 'Late Night City Glow',
    subtitle: 'Ambient urban street lights',
    uri: 'file:///android_asset/wallpapers/cozy_city.jpg',
  },
  {
    id: 'mountain_dusk',
    title: 'Alpine Horizon',
    subtitle: 'Quiet twilight peaks',
    uri: 'file:///android_asset/wallpapers/mountain_dusk.jpg',
  },
  {
    id: 'misty_forest',
    title: 'Emerald Mist',
    subtitle: 'Calm pine woodland',
    uri: 'file:///android_asset/wallpapers/misty_forest.jpg',
  },
  {
    id: 'ocean_night',
    title: 'Silent Tide',
    subtitle: 'Minimalist ocean waves',
    uri: 'file:///android_asset/wallpapers/ocean_night.jpg',
  },
];

export const VIDEO_RADIOS: VibeChannel[] = [
  {
    id: 'lofi-girl',
    title: 'Lofi Study Radio',
    subtitle: 'by Lofi Girl 24/7',
    kind: 'youtube',
    videoId: 'jfKfPfyJRdk',
    thumbColor: '#3B2C52',
    thumbUri: 'file:///android_asset/wallpapers/cozy_city.jpg',
  },
  {
    id: 'synthwave-chill',
    title: 'Synthwave Night Drive',
    subtitle: 'beats to chill / code to',
    kind: 'youtube',
    videoId: '4xDzrJKXOOY',
    thumbColor: '#2E1F47',
    thumbUri: 'file:///android_asset/wallpapers/star_trails.jpg',
  },
  {
    id: 'best-lofi-mix',
    title: 'Late Night Lofi Mix',
    subtitle: 'Chill Ambient Beats',
    kind: 'youtube',
    videoId: 'n61ULEU7CO0',
    thumbColor: '#1E2D3B',
    thumbUri: 'file:///android_asset/wallpapers/mountain_dusk.jpg',
  },
  {
    id: 'jellyfish-cam',
    title: 'Jellyfish Aquarium',
    subtitle: 'Monterey Bay Aquarium Live',
    kind: 'youtube',
    videoId: 'goBh1cHSVN4',
    thumbColor: '#0A2540',
    thumbUri: 'file:///android_asset/wallpapers/ocean_night.jpg',
  },
  {
    id: 'nasa-earth',
    title: 'NASA Space Live',
    subtitle: 'Official NASA Broadcast',
    kind: 'youtube',
    videoId: 'sdqmf-ZuWJ4',
    thumbColor: '#111827',
    thumbUri: 'file:///android_asset/wallpapers/star_trails.jpg',
  },
];

export const AUDIO_RADIOS: VibeChannel[] = [
  {
    id: 'audio-rain',
    title: 'Night Rain',
    subtitle: 'Offline Warm Rainfall',
    kind: 'audio',
    audioPreset: 'rain',
    thumbColor: '#131D30',
  },
  {
    id: 'audio-ocean',
    title: 'Ocean Surf',
    subtitle: 'Offline Rolling Waves',
    kind: 'audio',
    audioPreset: 'ocean',
    thumbColor: '#0A222D',
  },
  {
    id: 'audio-brown',
    title: 'Brown Noise',
    subtitle: 'Deep Warm Focus Hum',
    kind: 'audio',
    audioPreset: 'brown',
    thumbColor: '#241810',
  },
  {
    id: 'audio-pink',
    title: 'Pink Noise',
    subtitle: 'Soft Balanced Ambience',
    kind: 'audio',
    audioPreset: 'pink',
    thumbColor: '#251324',
  },
  {
    id: 'audio-white',
    title: 'White Noise',
    subtitle: 'Clean Static Shield',
    kind: 'audio',
    audioPreset: 'white',
    thumbColor: '#181A20',
  },
];

export const DAILY_QUOTES: QuoteItem[] = [
  { text: 'The future depends on what you do today.', author: 'Mahatma Gandhi' },
  { text: 'Simplicity is about subtracting the obvious and adding the meaningful.', author: 'John Maeda' },
  { text: 'Small daily improvements over time create stunning results.', author: 'Robin Sharma' },
  { text: 'Focus is a matter of deciding what things you are not going to do.', author: 'John Carmack' },
  { text: 'Calm mind brings inner strength and self-confidence.', author: 'Dalai Lama' },
];

export const MOCK_AGENDA_EVENTS = [
  { dayLabel: 'Thu', dateNum: '18', title: 'No events today', time: '', muted: true },
  { dayLabel: 'Sat', dateNum: '20', title: 'Deep Focus Block', time: '10:00 AM - 12:00 PM', muted: false },
  { dayLabel: 'Mon', dateNum: '22', title: 'Design & Code Sync', time: '4:30 PM - 5:15 PM', muted: false },
];

/** Extracts 11-char YouTube video ID from standard watch, youtu.be, live, or embed URLs. */
export function extractYoutubeId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(
    /(?:youtube\.com\/(?:watch\?.*?v=|live\/|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  return match?.[1] ?? null;
}
