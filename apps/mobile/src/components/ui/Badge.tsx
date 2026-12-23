import React from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { fonts } from '../../theme/typography';

export type BadgeVariant = 'success' | 'warning' | 'destructive' | 'info' | 'secondary' | 'default' | 'outline';

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  style?: StyleProp<ViewStyle>;
}

export function Badge({ children, variant = 'default', style }: BadgeProps) {
  const { colors } = useTheme();

  let bg = colors.secondary;
  let text = colors.secondaryForeground;
  let border = 'transparent';

  switch (variant) {
    case 'success':
      bg = colors.successBg;
      text = colors.success;
      border = colors.successBorder;
      break;
    case 'warning':
      bg = colors.warningBg;
      text = colors.warning;
      border = colors.warningBorder;
      break;
    case 'info':
      bg = colors.infoBg;
      text = colors.info;
      border = colors.infoBorder;
      break;
    case 'destructive':
      bg = colors.destructiveBg;
      text = colors.destructive;
      border = colors.destructiveBorder;
      break;
    case 'outline':
      bg = 'transparent';
      text = colors.foreground;
      border = colors.border;
      break;
  }

  return (
    <View style={[styles.badge, { backgroundColor: bg, borderColor: border }, style]}>
      <Text style={[styles.text, { color: text }]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontWeight: '500',
    fontFamily: fonts.medium,
  },
});

