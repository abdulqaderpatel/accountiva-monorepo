import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { fonts } from '../../theme/typography';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive';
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

  switch (variant) {
    case 'secondary':
      bg = colors.secondary;
      text = colors.secondaryForeground;
      border = 'transparent';
      break;
    case 'outline':
      bg = colors.background;
      text = colors.foreground;
      border = colors.border;
      break;
    case 'ghost':
      bg = 'transparent';
      text = colors.foreground;
      border = 'transparent';
      break;
    case 'destructive':
      bg = colors.destructive;
      text = colors.destructiveForeground;
      border = 'transparent';
      break;
  }

  const sizeStyle =
    size === 'sm' ? styles.sizeSm : size === 'lg' ? styles.sizeLg : styles.sizeDefault;

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        sizeStyle,
        {
          backgroundColor: bg,
          borderColor: border,
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      {typeof children === 'string' || typeof children === 'number' ? (
        <Text style={[styles.text, size === 'sm' && styles.textSm, { color: text }, textStyle]}>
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
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizeDefault: {
    minHeight: 42,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  sizeSm: {
    minHeight: 36,
    paddingVertical: 7,
    paddingHorizontal: 12,
  },
  sizeLg: {
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  text: {
    fontSize: 14,
    fontWeight: '500',
    fontFamily: fonts.medium,
  },
  textSm: {
    fontSize: 13,
  },
});

