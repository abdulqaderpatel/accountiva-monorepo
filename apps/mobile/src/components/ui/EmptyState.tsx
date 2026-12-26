import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { LucideIcon } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { fonts, m3Shape, m3Type } from '../../theme/typography';
import { Button } from './Button';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  actionIcon?: LucideIcon;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  style?: ViewStyle;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionIcon: ActionIcon,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  style,
}: EmptyStateProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, style]}>
      {/* M3 Tonal Icon Container (56x56dp) */}
      <View
        style={[
          styles.iconContainer,
          {
            backgroundColor: colors.surfaceContainerHigh,
          },
        ]}
      >
        <Icon size={24} color={colors.onSurfaceVariant} />
      </View>

      {/* Title & Description */}
      <View style={styles.textContainer}>
        <Text style={[styles.title, { color: colors.onSurface }]}>{title}</Text>
        <Text style={[styles.description, { color: colors.onSurfaceVariant }]}>
          {description}
        </Text>
      </View>

      {/* Action Buttons */}
      {(actionLabel && onAction) || (secondaryActionLabel && onSecondaryAction) ? (
        <View style={styles.actionsContainer}>
          {actionLabel && onAction ? (
            <Button onPress={onAction} style={{ width: '100%' }}>
              {ActionIcon && (
                <ActionIcon size={18} color={colors.primaryForeground} />
              )}
              <Text style={[styles.primaryButtonText, { color: colors.primaryForeground }]}>
                {actionLabel}
              </Text>
            </Button>
          ) : null}

          {secondaryActionLabel && onSecondaryAction ? (
            <Button variant="outlined" onPress={onSecondaryAction} style={{ width: '100%' }}>
              {secondaryActionLabel}
            </Button>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 48,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: m3Shape.large,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  textContainer: {
    alignItems: 'center',
    marginBottom: 20,
    maxWidth: 300,
  },
  title: {
    ...m3Type.titleMedium,
    fontFamily: fonts.semiBold,
    textAlign: 'center',
    marginBottom: 6,
  },
  description: {
    ...m3Type.bodyMedium,
    textAlign: 'center',
  },
  actionsContainer: {
    alignItems: 'center',
    gap: 10,
    width: '100%',
    maxWidth: 240,
  },
  primaryButtonText: {
    ...m3Type.labelLarge,
    fontFamily: fonts.semiBold,
  },
});
