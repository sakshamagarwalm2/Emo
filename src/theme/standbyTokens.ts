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
  fontWeight: '200' | '300' | '400' | '600' | '700' | '900';
  letterSpacing?: number;
  isNew?: boolean;
}

/** Typography groups modeled on Screenshot 10 */
export const CLOCK_FONTS: ClockFontOption[] = [
  { id: 'system', label: 'System', category: 'sans', fontFamily: 'sans-serif-medium', fontWeight: '700' },
  { id: 'google-sans', label: 'Google Sans', category: 'sans', fontFamily: 'sans-serif', fontWeight: '600', letterSpacing: -1 },
  { id: 'inter', label: 'Inter', category: 'sans', fontFamily: 'sans-serif-medium', fontWeight: '700', letterSpacing: -2 },
  { id: 'manrope', label: 'Manrope', category: 'sans', fontFamily: 'sans-serif-light', fontWeight: '600', isNew: true },
  { id: 'space-grotesk', label: 'Space Grotesk', category: 'sans', fontFamily: 'sans-serif-condensed', fontWeight: '700', isNew: true },
  { id: 'dm-sans', label: 'DM Sans', category: 'sans', fontFamily: 'sans-serif', fontWeight: '700', isNew: true },

  { id: 'lora', label: 'Lora', category: 'serif', fontFamily: 'serif', fontWeight: '700' },
  { id: 'fraunces', label: 'Fraunces', category: 'serif', fontFamily: 'serif', fontWeight: '900', letterSpacing: -2 },
  { id: 'playfair', label: 'Playfair', category: 'serif', fontFamily: 'serif', fontWeight: '600' },
  { id: 'bodoni', label: 'Bodoni Moda', category: 'serif', fontFamily: 'serif', fontWeight: '300' },
  { id: 'besley', label: 'Besley', category: 'serif', fontFamily: 'serif', fontWeight: '400' },
  { id: 'montagu', label: 'Montagu', category: 'serif', fontFamily: 'serif', fontWeight: '700' },

  { id: 'condensed', label: 'Studio Narrow', category: 'display', fontFamily: 'sans-serif-condensed', fontWeight: '700', letterSpacing: 1 },
  { id: 'mono-tech', label: 'Mono HUD', category: 'display', fontFamily: 'monospace', fontWeight: '700', letterSpacing: -1, isNew: true },
  { id: 'ultra-light', label: 'Thin OLED', category: 'display', fontFamily: 'sans-serif-thin', fontWeight: '200', letterSpacing: 2 },
  { id: 'heavy-block', label: 'Mega Block', category: 'display', fontFamily: 'sans-serif-black', fontWeight: '900', letterSpacing: -3, isNew: true },
];
