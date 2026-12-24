import React from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { fonts, m3Shape, m3Type } from '../../theme/typography';

export type BadgeVariant =
  | 'success'
  | 'warning'
  | 'destructive'
  | 'info'
  | 'secondary'
  | 'default'
  | 'outline';

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  style?: StyleProp<ViewStyle>;
}

export function Badge({ children, variant = 'default', style }: BadgeProps) {
  const { colors } = useTheme();

  let bg = colors.surfaceContainerHigh;
  let text = colors.onSurfaceVariant;
  let border = 'transparent';
  let borderWidth = 0;

  switch (variant) {
    case 'success':
      bg = colors.successBg;
      text = colors.success;
      break;
    case 'warning':
      bg = colors.warningBg;
      text = colors.warning;
      break;
    case 'info':
      bg = colors.infoBg;
      text = colors.info;
      break;
    case 'destructive':
      bg = colors.destructiveBg;
      text = colors.destructive;
      break;
    case 'outline':
      bg = 'transparent';
      text = colors.onSurfaceVariant;
      border = colors.outlineVariant;
      borderWidth = 1;
      break;
    case 'secondary':
    case 'default':
    default:
      bg = colors.secondaryContainer;
      text = colors.onSecondaryContainer;
      break;
  }

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: bg, borderColor: border, borderWidth },
        style,
      ]}
    >
      <Text style={[styles.text, { color: text }]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: m3Shape.small,
    alignSelf: 'flex-start',
  },
  text: {
    ...m3Type.labelSmall,
    fontFamily: fonts.semiBold,
  },
});
