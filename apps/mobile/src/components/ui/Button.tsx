import React from 'react';
import {
  Pressable,
  Text,
  StyleSheet,
  ViewStyle,
  TextStyle,
  Platform,
  View,
} from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { fonts, m3Shape, m3Type } from '../../theme/typography';

export type ButtonVariant =
  | 'primary'
  | 'filled'
  | 'secondary'
  | 'tonal'
  | 'outline'
  | 'outlined'
  | 'ghost'
  | 'text'
  | 'destructive';
export type ButtonSize = 'default' | 'sm' | 'lg';

interface ButtonProps {
  onPress: () => void;
  children: React.ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  style?: ViewStyle;
  textStyle?: TextStyle;
  disabled?: boolean;
  accessibilityLabel?: string;
}

export function Button({
  onPress,
  children,
  variant = 'primary',
  size = 'default',
  style,
  textStyle,
  disabled = false,
  accessibilityLabel,
}: ButtonProps) {
  const { colors, isDark } = useTheme();

  let bg = colors.primary;
  let text = colors.primaryForeground;
  let border = 'transparent';
  let borderWidth = 0;
  let rippleColor = isDark ? 'rgba(0, 0, 0, 0.16)' : 'rgba(255, 255, 255, 0.22)';

  switch (variant) {
    case 'secondary':
    case 'tonal':
      bg = colors.secondaryContainer;
      text = colors.onSecondaryContainer;
      rippleColor = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)';
      break;
    case 'outline':
    case 'outlined':
      bg = 'transparent';
      text = colors.primary;
      border = colors.outlineVariant;
      borderWidth = 1;
      rippleColor = isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(0, 0, 0, 0.06)';
      break;
    case 'ghost':
    case 'text':
      bg = 'transparent';
      text = colors.primary;
      rippleColor = isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(0, 0, 0, 0.06)';
      break;
    case 'destructive':
      bg = colors.destructive;
      text = colors.destructiveForeground;
      rippleColor = 'rgba(255, 255, 255, 0.22)';
      break;
    case 'primary':
    case 'filled':
    default:
      bg = colors.primary;
      text = colors.primaryForeground;
      rippleColor = isDark ? 'rgba(0, 0, 0, 0.16)' : 'rgba(255, 255, 255, 0.22)';
      break;
  }

  const sizeStyle =
    size === 'sm' ? styles.sizeSm : size === 'lg' ? styles.sizeLg : styles.sizeDefault;

  return (
    <View style={[styles.clip, { borderRadius: m3Shape.full }, style?.width ? { width: style.width } : undefined]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          accessibilityLabel ?? (typeof children === 'string' ? children : undefined)
        }
        accessibilityState={{ disabled }}
        android_ripple={disabled ? undefined : { color: rippleColor, borderless: false }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.button,
          sizeStyle,
          {
            backgroundColor: bg,
            borderColor: border,
            borderWidth,
            opacity: disabled ? 0.45 : pressed && Platform.OS !== 'android' ? 0.78 : 1,
          },
          style,
        ]}
      >
        {typeof children === 'string' || typeof children === 'number' ? (
          <Text
            style={[
              styles.text,
              size === 'sm' && styles.textSm,
              { color: text },
              textStyle,
            ]}
          >
            {children}
          </Text>
        ) : (
          children
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden',
  },
  button: {
    flexDirection: 'row',
    gap: 8,
    borderRadius: m3Shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizeDefault: {
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  sizeSm: {
    minHeight: 40,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  sizeLg: {
    minHeight: 56,
    paddingVertical: 14,
    paddingHorizontal: 28,
  },
  text: {
    ...m3Type.labelLarge,
    fontFamily: fonts.semiBold,
  },
  textSm: {
    fontSize: 13,
    lineHeight: 18,
  },
});
