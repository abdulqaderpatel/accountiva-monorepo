import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ViewStyle, TextStyle } from 'react-native';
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
}

export function Button({
  onPress,
  children,
  variant = 'primary',
  size = 'default',
  style,
  textStyle,
  disabled = false,
}: ButtonProps) {
  const { colors } = useTheme();

  let bg = colors.primary;
  let text = colors.primaryForeground;
  let border = 'transparent';
  let borderWidth = 0;

  switch (variant) {
    case 'secondary':
    case 'tonal':
      bg = colors.secondaryContainer;
      text = colors.onSecondaryContainer;
      break;
    case 'outline':
    case 'outlined':
      bg = 'transparent';
      text = colors.primary;
      border = colors.outlineVariant;
      borderWidth = 1;
      break;
    case 'ghost':
    case 'text':
      bg = 'transparent';
      text = colors.primary;
      break;
    case 'destructive':
      bg = colors.destructive;
      text = colors.destructiveForeground;
      break;
    case 'primary':
    case 'filled':
    default:
      bg = colors.primary;
      text = colors.primaryForeground;
      break;
  }

  const sizeStyle =
    size === 'sm' ? styles.sizeSm : size === 'lg' ? styles.sizeLg : styles.sizeDefault;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      activeOpacity={0.78}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        sizeStyle,
        {
          backgroundColor: bg,
          borderColor: border,
          borderWidth,
          opacity: disabled ? 0.45 : 1,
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
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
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
