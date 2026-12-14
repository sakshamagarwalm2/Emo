/**
 * Google Material You + AMOLED design tokens used across all StandBy OS modes,
 * customization sheets, and the PhoneBox PC Dock.
 */

export const STANDBY_COLORS = {
  bgAmoled: '#000000',
  surfaceDark: '#121319',
  surfaceElevated: '#1C1D26',
  pillDark: 'rgba(28, 30, 38, 0.88)',
  pillActive: '#36324B',
  pillActiveBorder: 'rgba(196, 181, 253, 0.35)',
  accentLavender: '#D0BCFF',
  accentLavenderStrong: '#B69DF8',
  onAccent: '#251447',
  textPrimary: '#F4F4F9',
  textSecondary: '#A8ABB8',
  textMuted: '#6E7280',
  borderSubtle: 'rgba(255, 255, 255, 0.08)',
  badgeNewBg: '#F6C6D0',
  badgeNewText: '#3A1520',
  success: '#34D399',
  warning: '#FBBF24',
  danger: '#F87171',
} as const;

export interface AccentSwatch {
  id: string;
  label: string;
  hex: string;
}

/** 14 Foreground accent swatches matching Screenshot 09 */
export const FOREGROUND_SWATCHES: AccentSwatch[] = [
  { id: 'coral', label: 'Coral', hex: '#F26258' },
  { id: 'sky', label: 'Sky Blue', hex: '#6DAEF8' },
  { id: 'amber', label: 'Amber', hex: '#DE9B46' },
  { id: 'lavender', label: 'Lavender', hex: '#B49BF7' },
  { id: 'pink', label: 'Rose Pink', hex: '#D87BB8' },
  { id: 'butter', label: 'Butter', hex: '#F6E066' },
  { id: 'peach', label: 'Peach', hex: '#F4A056' },
  { id: 'mint', label: 'Mint', hex: '#94DF89' },
  { id: 'emerald', label: 'Emerald', hex: '#16BF7A' },
  { id: 'white', label: 'Pure White', hex: '#F3F5F8' },
  { id: 'cyan', label: 'Electric Cyan', hex: '#00BCE3' },
  { id: 'jade', label: 'Jade', hex: '#14BA7A' },
  { id: 'lime', label: 'Neon Green', hex: '#28EC0F' },
  { id: 'mist', label: 'Twilight Mist', hex: '#8894B2' },
];

export type ClockFontCategory = 'sans' | 'serif' | 'display';

export interface ClockFontOption {
  id: string;
  label: string;
  category: ClockFontCategory;
  fontFamily: string;
  fontWeight: 'normal' | '100' | '200' | '300' | '400' | '500' | '600' | '700' | '800' | '900';
  fontStyle?: 'normal' | 'italic';
  letterSpacing?: number;
  isNew?: boolean;
}

/** Typography groups with distinct native Android typefaces (Screenshot 10) */
export const CLOCK_FONTS: ClockFontOption[] = [
  { id: 'system', label: 'System', category: 'sans', fontFamily: 'sans-serif-medium', fontWeight: 'normal' },
  { id: 'google-sans', label: 'Google Sans', category: 'sans', fontFamily: 'sans-serif', fontWeight: '700', letterSpacing: -1.5 },
  { id: 'inter', label: 'Inter', category: 'sans', fontFamily: 'sans-serif', fontWeight: '500', letterSpacing: -2 },
  { id: 'manrope', label: 'Light Clean', category: 'sans', fontFamily: 'sans-serif-light', fontWeight: 'normal', isNew: true },
  { id: 'space-grotesk', label: 'Condensed', category: 'sans', fontFamily: 'sans-serif-condensed', fontWeight: '700', letterSpacing: 0.5, isNew: true },
  { id: 'dm-sans', label: 'Heavy Sans', category: 'sans', fontFamily: 'sans-serif-black', fontWeight: 'normal', letterSpacing: -2, isNew: true },

  { id: 'lora', label: 'Lora', category: 'serif', fontFamily: 'serif', fontWeight: '700' },
  { id: 'fraunces', label: 'Fraunces', category: 'serif', fontFamily: 'serif', fontWeight: '900', letterSpacing: -2 },
  { id: 'playfair', label: 'Playfair', category: 'serif', fontFamily: 'serif', fontWeight: 'normal', fontStyle: 'italic' },
  { id: 'bodoni', label: 'Editorial', category: 'serif', fontFamily: 'serif', fontWeight: '300', letterSpacing: 1 },
  { id: 'besley', label: 'Slab Casual', category: 'serif', fontFamily: 'casual', fontWeight: 'normal' },

  { id: 'condensed', label: 'Tall Narrow', category: 'display', fontFamily: 'sans-serif-condensed-light', fontWeight: 'normal', letterSpacing: 1.5 },
  { id: 'mono-tech', label: 'Mono HUD', category: 'display', fontFamily: 'monospace', fontWeight: '700', letterSpacing: -1, isNew: true },
  { id: 'ultra-light', label: 'Thin OLED', category: 'display', fontFamily: 'sans-serif-thin', fontWeight: 'normal', letterSpacing: 2 },
  { id: 'script-display', label: 'Script Glow', category: 'display', fontFamily: 'cursive', fontWeight: 'normal', letterSpacing: 0, isNew: true },
  { id: 'heavy-block', label: 'Mega Block', category: 'display', fontFamily: 'sans-serif-black', fontWeight: 'normal', letterSpacing: -3, isNew: true },
];
