import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle, Platform } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { m3Shape } from '../../theme/typography';

export type CardVariant = 'outlined' | 'filled' | 'elevated';

interface CardProps {
  children: React.ReactNode;
  variant?: CardVariant;
  style?: StyleProp<ViewStyle>;
}

export function Card({ children, variant = 'outlined', style }: CardProps) {
  const { colors } = useTheme();

  const variantStyle: ViewStyle =
    variant === 'filled'
      ? {
          backgroundColor: colors.surfaceContainerLow,
          borderWidth: 0,
        }
      : variant === 'elevated'
      ? {
          backgroundColor: colors.surfaceContainerLowest,
          borderWidth: 0,
          ...Platform.select({
            ios: {
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: 0.08,
              shadowRadius: 4,
            },
            android: { elevation: 2 },
            default: {
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: 0.06,
              shadowRadius: 3,
            },
          }),
        }
      : {
          backgroundColor: colors.card,
          borderColor: colors.outlineVariant,
          borderWidth: 1,
        };

  return <View style={[styles.card, variantStyle, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: m3Shape.large,
    padding: 16,
  },
});
