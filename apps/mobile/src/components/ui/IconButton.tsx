import React from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  StyleProp,
  ViewStyle,
  Platform,
} from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { m3Shape } from '../../theme/typography';

export type IconButtonVariant = 'standard' | 'tonal' | 'filled' | 'outlined';

interface IconButtonProps {
  onPress: () => void;
  accessibilityLabel: string;
  children: React.ReactNode;
  variant?: IconButtonVariant;
  size?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Material Design 3 IconButton with guaranteed 48x48dp minimum touch target,
 * clipped circular Android ripple feedback, and required accessibility label.
 */
export function IconButton({
  onPress,
  accessibilityLabel,
  children,
  variant = 'standard',
  size = 48,
  disabled = false,
  style,
}: IconButtonProps) {
  const { colors, isDark } = useTheme();

  let bg = 'transparent';
  let borderColor = 'transparent';
  let borderWidth = 0;
  let rippleColor = isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(0, 0, 0, 0.08)';

  switch (variant) {
    case 'tonal':
      bg = colors.secondaryContainer;
      rippleColor = isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(0, 0, 0, 0.10)';
      break;
    case 'filled':
      bg = colors.primary;
      rippleColor = isDark ? 'rgba(0, 0, 0, 0.18)' : 'rgba(255, 255, 255, 0.24)';
      break;
    case 'outlined':
      bg = 'transparent';
      borderColor = colors.outlineVariant;
      borderWidth = 1;
      break;
    case 'standard':
    default:
      break;
  }

  return (
    <View
      style={[
        styles.clip,
        {
          width: size,
          height: size,
          borderRadius: m3Shape.full,
        },
        style,
      ]}
    >
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled }}
        android_ripple={disabled ? undefined : { color: rippleColor, borderless: false }}
        style={({ pressed }) => [
          styles.button,
          {
            width: size,
            height: size,
            borderRadius: m3Shape.full,
            backgroundColor: bg,
            borderColor,
            borderWidth,
            opacity: disabled ? 0.38 : pressed && Platform.OS !== 'android' ? 0.7 : 1,
          },
        ]}
      >
        {children}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden',
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
