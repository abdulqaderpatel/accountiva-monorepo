export type AccentName = 'neutral' | 'blue' | 'emerald' | 'violet' | 'amber' | 'rose';

export interface ThemeColors {
  // Legacy / shared semantic tokens (kept for 100% screen compatibility)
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

  // Material Design 3 tonal color roles
  surface: string;
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  onSurface: string;
  onSurfaceVariant: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  outline: string;
  outlineVariant: string;
  errorContainer: string;
  onErrorContainer: string;
}

/* Material Design 3 Neutral Tonal Palette (Accountiva Mobile) */
export const lightColors: ThemeColors = {
  background: '#F9F9FB',
  foreground: '#1A1C1E',
  card: '#FFFFFF',
  cardForeground: '#1A1C1E',
  popover: '#FFFFFF',
  popoverForeground: '#1A1C1E',
  surfaceSubtle: '#F3F4F6',
  surfaceMuted: '#EDEEF2',
  surfaceRaised: '#FFFFFF',
  border: '#E0E2E7',
  muted: '#EDEEF2',
  mutedForeground: '#5C616B',
  accent: '#E8EAEE',
  accentForeground: '#1A1C1E',
  primary: '#1E293B',
  primaryForeground: '#FFFFFF',
  secondary: '#E6EAF0',
  secondaryForeground: '#1E293B',
  success: '#146C2E',
  successBg: '#E6F4EA',
  successBorder: '#B7DFC2',
  warning: '#8A4F00',
  warningBg: '#FEF3DC',
  warningBorder: '#F5D599',
  info: '#185ABC',
  infoBg: '#E8F0FE',
  infoBorder: '#BDD2FA',
  destructive: '#B3261E',
  destructiveForeground: '#FFFFFF',
  destructiveBg: '#F9DEDC',
  destructiveBorder: '#F2B8B5',
  input: '#C4C7CE',
  ring: '#1E293B',

  // M3 roles
  surface: '#F9F9FB',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#F4F5F8',
  surfaceContainer: '#EEEFF3',
  surfaceContainerHigh: '#E8E9EE',
  surfaceContainerHighest: '#E2E3E9',
  onSurface: '#1A1C1E',
  onSurfaceVariant: '#5C616B',
  primaryContainer: '#E2E8F0',
  onPrimaryContainer: '#0F172A',
  secondaryContainer: '#E4E7EC',
  onSecondaryContainer: '#1A1C1E',
  outline: '#747881',
  outlineVariant: '#E0E2E7',
  errorContainer: '#F9DEDC',
  onErrorContainer: '#410E0B',
};

export const darkColors: ThemeColors = {
  background: '#111316',
  foreground: '#E3E5EA',
  card: '#191C20',
  cardForeground: '#E3E5EA',
  popover: '#22262B',
  popoverForeground: '#E3E5EA',
  surfaceSubtle: '#16191D',
  surfaceMuted: '#22262B',
  surfaceRaised: '#282D34',
  border: '#2E333B',
  muted: '#22262B',
  mutedForeground: '#9BA1AB',
  accent: '#2A2F36',
  accentForeground: '#E3E5EA',
  primary: '#E2E8F0',
  primaryForeground: '#0F172A',
  secondary: '#2A2F36',
  secondaryForeground: '#E3E5EA',
  success: '#6DD58C',
  successBg: 'rgba(109, 213, 140, 0.16)',
  successBorder: 'rgba(109, 213, 140, 0.30)',
  warning: '#FBCB77',
  warningBg: 'rgba(251, 203, 119, 0.16)',
  warningBorder: 'rgba(251, 203, 119, 0.30)',
  info: '#8AB4F8',
  infoBg: 'rgba(138, 180, 248, 0.16)',
  infoBorder: 'rgba(138, 180, 248, 0.30)',
  destructive: '#F2B8B5',
  destructiveForeground: '#601410',
  destructiveBg: 'rgba(242, 184, 181, 0.16)',
  destructiveBorder: 'rgba(242, 184, 181, 0.30)',
  input: '#434851',
  ring: '#E2E8F0',

  // M3 roles
  surface: '#111316',
  surfaceContainerLowest: '#0D0F12',
  surfaceContainerLow: '#191C20',
  surfaceContainer: '#1E2126',
  surfaceContainerHigh: '#272B32',
  surfaceContainerHighest: '#31363E',
  onSurface: '#E3E5EA',
  onSurfaceVariant: '#9BA1AB',
  primaryContainer: '#2D3748',
  onPrimaryContainer: '#E2E8F0',
  secondaryContainer: '#2E343D',
  onSecondaryContainer: '#E3E5EA',
  outline: '#8D929C',
  outlineVariant: '#2E333B',
  errorContainer: '#8C1D18',
  onErrorContainer: '#F9DEDC',
};

interface AccentTokenSet {
  primary: string;
  primaryForeground: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  ring: string;
}

export const accentPalettes: Record<
  AccentName,
  {
    label: string;
    swatch: string;
    light: AccentTokenSet;
    dark: AccentTokenSet;
  }
> = {
  neutral: {
    label: 'Neutral',
    swatch: '#1E293B',
    light: {
      primary: '#1E293B',
      primaryForeground: '#FFFFFF',
      primaryContainer: '#E2E8F0',
      onPrimaryContainer: '#0F172A',
      secondaryContainer: '#E4E7EC',
      onSecondaryContainer: '#1A1C1E',
      ring: '#1E293B',
    },
    dark: {
      primary: '#E2E8F0',
      primaryForeground: '#0F172A',
      primaryContainer: '#2D3748',
      onPrimaryContainer: '#E2E8F0',
      secondaryContainer: '#2E343D',
      onSecondaryContainer: '#E3E5EA',
      ring: '#E2E8F0',
    },
  },
  blue: {
    label: 'Blue',
    swatch: '#1D4ED8',
    light: {
      primary: '#1D4ED8',
      primaryForeground: '#FFFFFF',
      primaryContainer: '#DBEAFE',
      onPrimaryContainer: '#1E3A8A',
      secondaryContainer: '#E0E7FF',
      onSecondaryContainer: '#1E293B',
      ring: '#1D4ED8',
    },
    dark: {
      primary: '#93C5FD',
      primaryForeground: '#0F172A',
      primaryContainer: '#1E3A8A',
      onPrimaryContainer: '#DBEAFE',
      secondaryContainer: '#1E293B',
      onSecondaryContainer: '#DBEAFE',
      ring: '#93C5FD',
    },
  },
  emerald: {
    label: 'Emerald',
    swatch: '#047857',
    light: {
      primary: '#047857',
      primaryForeground: '#FFFFFF',
      primaryContainer: '#D1FAE5',
      onPrimaryContainer: '#064E3B',
      secondaryContainer: '#DDF3EA',
      onSecondaryContainer: '#102A22',
      ring: '#047857',
    },
    dark: {
      primary: '#6EE7B7',
      primaryForeground: '#064E3B',
      primaryContainer: '#065F46',
      onPrimaryContainer: '#D1FAE5',
      secondaryContainer: '#183329',
      onSecondaryContainer: '#D1FAE5',
      ring: '#6EE7B7',
    },
  },
  violet: {
    label: 'Violet',
    swatch: '#6D28D9',
    light: {
      primary: '#6D28D9',
      primaryForeground: '#FFFFFF',
      primaryContainer: '#EDE9FE',
      onPrimaryContainer: '#4C1D95',
      secondaryContainer: '#EAE6F8',
      onSecondaryContainer: '#231A3D',
      ring: '#6D28D9',
    },
    dark: {
      primary: '#C4B5FD',
      primaryForeground: '#2E1065',
      primaryContainer: '#4C1D95',
      onPrimaryContainer: '#EDE9FE',
      secondaryContainer: '#2B2344',
      onSecondaryContainer: '#EDE9FE',
      ring: '#C4B5FD',
    },
  },
  amber: {
    label: 'Amber',
    swatch: '#B45309',
    light: {
      primary: '#B45309',
      primaryForeground: '#FFFFFF',
      primaryContainer: '#FEF3C7',
      onPrimaryContainer: '#78350F',
      secondaryContainer: '#F7EBD5',
      onSecondaryContainer: '#362109',
      ring: '#B45309',
    },
    dark: {
      primary: '#FCD34D',
      primaryForeground: '#451A03',
      primaryContainer: '#78350F',
      onPrimaryContainer: '#FEF3C7',
      secondaryContainer: '#3B2814',
      onSecondaryContainer: '#FEF3C7',
      ring: '#FCD34D',
    },
  },
  rose: {
    label: 'Rose',
    swatch: '#BE123C',
    light: {
      primary: '#BE123C',
      primaryForeground: '#FFFFFF',
      primaryContainer: '#FFE4E6',
      onPrimaryContainer: '#881337',
      secondaryContainer: '#F7E2E5',
      onSecondaryContainer: '#3A151F',
      ring: '#BE123C',
    },
    dark: {
      primary: '#FDA4AF',
      primaryForeground: '#4C0519',
      primaryContainer: '#881337',
      onPrimaryContainer: '#FFE4E6',
      secondaryContainer: '#3C1B24',
      onSecondaryContainer: '#FFE4E6',
      ring: '#FDA4AF',
    },
  },
};
