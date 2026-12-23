export type AccentName = 'neutral' | 'blue' | 'emerald' | 'violet' | 'amber' | 'rose';

export interface ThemeColors {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  popover: string;
  popoverForeground: string;
  surfaceSubtle: string;
  surfaceMuted: string;
  surfaceRaised: string;
  border: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  success: string;
  successBg: string;
  successBorder: string;
  warning: string;
  warningBg: string;
  warningBorder: string;
  info: string;
  infoBg: string;
  infoBorder: string;
  destructive: string;
  destructiveForeground: string;
  destructiveBg: string;
  destructiveBorder: string;
  input: string;
  ring: string;
}

/* Official shadcn/ui v4 Neutral palette (exact hex equivalents) */
export const lightColors: ThemeColors = {
  background: '#ffffff',
  foreground: '#0a0a0a',
  card: '#ffffff',
  cardForeground: '#0a0a0a',
  popover: '#ffffff',
  popoverForeground: '#0a0a0a',
  surfaceSubtle: '#fafafa',
  surfaceMuted: '#f5f5f5',
  surfaceRaised: '#ffffff',
  border: '#e5e5e5',
  muted: '#f5f5f5',
  mutedForeground: '#737373',
  accent: '#f5f5f5',
  accentForeground: '#171717',
  primary: '#171717',
  primaryForeground: '#fafafa',
  secondary: '#f5f5f5',
  secondaryForeground: '#171717',
  success: '#15803d',
  successBg: 'rgba(21, 128, 61, 0.10)',
  successBorder: 'rgba(21, 128, 61, 0.25)',
  warning: '#b45309',
  warningBg: 'rgba(180, 83, 9, 0.10)',
  warningBorder: 'rgba(180, 83, 9, 0.25)',
  info: '#1d4ed8',
  infoBg: 'rgba(29, 78, 216, 0.10)',
  infoBorder: 'rgba(29, 78, 216, 0.25)',
  destructive: '#e7000b',
  destructiveForeground: '#fafafa',
  destructiveBg: 'rgba(231, 0, 11, 0.10)',
  destructiveBorder: 'rgba(231, 0, 11, 0.25)',
  input: '#e5e5e5',
  ring: '#a1a1a1',
};

export const darkColors: ThemeColors = {
  background: '#0a0a0a',
  foreground: '#fafafa',
  card: '#171717',
  cardForeground: '#fafafa',
  popover: '#171717',
  popoverForeground: '#fafafa',
  surfaceSubtle: '#171717',
  surfaceMuted: '#262626',
  surfaceRaised: '#262626',
  border: 'rgba(255, 255, 255, 0.10)',
  muted: '#262626',
  mutedForeground: '#a1a1a1',
  accent: '#262626',
  accentForeground: '#fafafa',
  primary: '#e5e5e5',
  primaryForeground: '#171717',
  secondary: '#262626',
  secondaryForeground: '#fafafa',
  success: '#34d399',
  successBg: 'rgba(52, 211, 153, 0.14)',
  successBorder: 'rgba(52, 211, 153, 0.28)',
  warning: '#fbbf24',
  warningBg: 'rgba(251, 191, 36, 0.14)',
  warningBorder: 'rgba(251, 191, 36, 0.28)',
  info: '#60a5fa',
  infoBg: 'rgba(96, 165, 250, 0.14)',
  infoBorder: 'rgba(96, 165, 250, 0.28)',
  destructive: '#ff6467',
  destructiveForeground: '#fafafa',
  destructiveBg: 'rgba(255, 100, 103, 0.14)',
  destructiveBorder: 'rgba(255, 100, 103, 0.28)',
  input: 'rgba(255, 255, 255, 0.15)',
  ring: '#737373',
};

export const accentPalettes: Record<
  AccentName,
  {
    label: string;
    swatch: string;
    light: { primary: string; primaryForeground: string; ring: string };
    dark: { primary: string; primaryForeground: string; ring: string };
  }
> = {
  neutral: {
    label: 'Neutral',
    swatch: '#171717',
    light: { primary: '#171717', primaryForeground: '#fafafa', ring: '#a1a1a1' },
    dark: { primary: '#e5e5e5', primaryForeground: '#171717', ring: '#737373' },
  },
  blue: {
    label: 'Blue',
    swatch: '#2563eb',
    light: { primary: '#2563eb', primaryForeground: '#fafafa', ring: '#2563eb' },
    dark: { primary: '#60a5fa', primaryForeground: '#0a0a0a', ring: '#60a5fa' },
  },
  emerald: {
    label: 'Emerald',
    swatch: '#059669',
    light: { primary: '#059669', primaryForeground: '#fafafa', ring: '#059669' },
    dark: { primary: '#34d399', primaryForeground: '#0a0a0a', ring: '#34d399' },
  },
  violet: {
    label: 'Violet',
    swatch: '#7c3aed',
    light: { primary: '#7c3aed', primaryForeground: '#fafafa', ring: '#7c3aed' },
    dark: { primary: '#a78bfa', primaryForeground: '#0a0a0a', ring: '#a78bfa' },
  },
  amber: {
    label: 'Amber',
    swatch: '#d97706',
    light: { primary: '#d97706', primaryForeground: '#fafafa', ring: '#d97706' },
    dark: { primary: '#fbbf24', primaryForeground: '#0a0a0a', ring: '#fbbf24' },
  },
  rose: {
    label: 'Rose',
    swatch: '#e11d48',
    light: { primary: '#e11d48', primaryForeground: '#fafafa', ring: '#e11d48' },
    dark: { primary: '#fb7185', primaryForeground: '#0a0a0a', ring: '#fb7185' },
  },
};

