import React from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { fonts } from '../../theme/typography';

export type StatusTone = 'success' | 'warning' | 'destructive' | 'info' | 'neutral';

interface StatusDotProps {
  label: string;
  tone?: StatusTone;
  style?: StyleProp<ViewStyle>;
}

export function StatusDot({ label, tone = 'neutral', style }: StatusDotProps) {
  const { colors } = useTheme();

  const dotColor =
    tone === 'success'
      ? colors.success
      : tone === 'warning'
      ? colors.warning
      : tone === 'destructive'
      ? colors.destructive
      : tone === 'info'
      ? colors.info
      : colors.mutedForeground;

  return (
    <View style={[styles.row, style]}>
      <View style={[styles.dot, { backgroundColor: dotColor }]} />
      <Text style={[styles.label, { color: colors.foreground }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export function getStatusTone(status?: string | null): StatusTone {
  switch ((status || '').toLowerCase().trim()) {
    case 'paid':
    case 'accepted':
    case 'applied':
    case 'closed':
    case 'completed':
    case 'active':
    case 'invoiced':
    case 'approved':
      return 'success';
    case 'outstanding':
    case 'due':
    case 'pending':
    case 'sent':
    case 'open':
    case 'partial':
    case 'partially paid':
      return 'warning';
    case 'overdue':
    case 'declined':
    case 'void':
    case 'cancelled':
    case 'rejected':
    case 'unpaid':
      return 'destructive';
    case 'viewed':
      return 'info';
    default:
      return 'neutral';
  }
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
    fontFamily: fonts.medium,
  },
});
