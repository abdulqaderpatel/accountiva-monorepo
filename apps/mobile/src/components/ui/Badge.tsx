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
      bg = colors.secondary;
      text = colors.secondaryForeground;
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
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 0,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontWeight: '500',
    fontFamily: fonts.medium,
  },
});

