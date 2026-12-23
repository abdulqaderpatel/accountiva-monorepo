import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { LucideIcon } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { fonts } from '../../theme/typography';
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
      {/* Icon Badge */}
      <View
        style={[
          styles.iconContainer,
          {
            backgroundColor: colors.muted,
          },
        ]}
      >
        <Icon size={22} color={colors.mutedForeground} />
      </View>

      {/* Title & Description */}
      <View style={styles.textContainer}>
        <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
        <Text style={[styles.description, { color: colors.mutedForeground }]}>
          {description}
        </Text>
      </View>

      {/* Action Buttons */}
      {(actionLabel && onAction) || (secondaryActionLabel && onSecondaryAction) ? (
        <View style={styles.actionsContainer}>
          {actionLabel && onAction ? (
            <Button
              size="sm"
              onPress={onAction}
              style={{ width: '100%' }}
            >
              {ActionIcon && (
                <ActionIcon size={15} color={colors.primaryForeground} />
              )}
              <Text style={[styles.primaryButtonText, { color: colors.primaryForeground }]}>
                {actionLabel}
              </Text>
            </Button>
          ) : null}

          {secondaryActionLabel && onSecondaryAction ? (
            <Button
              variant="outline"
              size="sm"
              onPress={onSecondaryAction}
            >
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
    paddingVertical: 40,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  textContainer: {
    alignItems: 'center',
    marginBottom: 18,
    maxWidth: 280,
  },
  title: {
    fontSize: 16,
    fontFamily: fonts.semiBold,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 4,
  },
  description: {
    fontSize: 13,
    fontFamily: fonts.regular,
    textAlign: 'center',
    lineHeight: 19,
  },
  actionsContainer: {
    alignItems: 'center',
    gap: 8,
    width: '100%',
    maxWidth: 220,
  },
  primaryButtonText: {
    fontSize: 13,
    fontFamily: fonts.medium,
    fontWeight: '500',
  },
});

