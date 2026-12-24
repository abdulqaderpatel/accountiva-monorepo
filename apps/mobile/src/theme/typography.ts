import { Platform } from 'react-native';

export const fonts = {
  regular: Platform.select({
    web: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    default: 'PlusJakartaSans_400Regular',
  }),
  medium: Platform.select({
    web: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    default: 'PlusJakartaSans_500Medium',
  }),
  semiBold: Platform.select({
    web: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    default: 'PlusJakartaSans_600SemiBold',
  }),
  bold: Platform.select({
    web: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    default: 'PlusJakartaSans_700Bold',
  }),
  extraBold: Platform.select({
    web: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    default: 'PlusJakartaSans_800ExtraBold',
  }),
  display: Platform.select({
    web: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    default: 'PlusJakartaSans_700Bold',
  }),
  mono: Platform.select({
    web: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    default: 'PlusJakartaSans_500Medium',
  }),
};

/** Material Design 3 Shape Scale */
export const m3Shape = {
  none: 0,
  extraSmall: 4,
  small: 8,
  medium: 12,
  large: 16,
  extraLarge: 28,
  full: 9999,
} as const;

/** Material Design 3 Type Scale */
export const m3Type = {
  displaySmall: {
    fontFamily: fonts.bold,
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: -0.5,
  },
  headlineMedium: {
    fontFamily: fonts.semiBold,
    fontSize: 28,
    lineHeight: 36,
    letterSpacing: -0.25,
  },
  headlineSmall: {
    fontFamily: fonts.semiBold,
    fontSize: 24,
    lineHeight: 32,
    letterSpacing: -0.15,
  },
  titleLarge: {
    fontFamily: fonts.semiBold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: 0,
  },
  titleMedium: {
    fontFamily: fonts.semiBold,
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.1,
  },
  titleSmall: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.1,
  },
  bodyLarge: {
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.15,
  },
  bodyMedium: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.15,
  },
  bodySmall: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.2,
  },
  labelLarge: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.1,
  },
  labelMedium: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.3,
  },
  labelSmall: {
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.3,
  },
} as const;
