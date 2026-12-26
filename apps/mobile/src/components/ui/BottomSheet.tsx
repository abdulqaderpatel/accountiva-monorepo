import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { X } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { fonts, m3Shape, m3Type } from '../../theme/typography';

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  maxHeightPercent?: `${number}%`;
}

export function BottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  headerRight,
  children,
  contentStyle,
  maxHeightPercent = '90%',
}: BottomSheetProps) {
  const { colors } = useTheme();

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Dismiss sheet"
        />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surfaceContainerLow,
              maxHeight: maxHeightPercent,
            },
            contentStyle,
          ]}
        >
          {/* Material Design 3 Drag Handle (32x4dp) */}
          <View style={styles.handleWrap}>
            <View
              style={[
                styles.handle,
                { backgroundColor: colors.onSurfaceVariant, opacity: 0.4 },
              ]}
            />
          </View>
          {(title || headerRight) && (
            <View style={[styles.header, { borderBottomColor: colors.outlineVariant }]}>
              <View style={styles.headerText}>
                {title ? (
                  <Text style={[styles.title, { color: colors.onSurface }]} numberOfLines={1}>
                    {title}
                  </Text>
                ) : null}
                {subtitle ? (
                  <Text
                    style={[styles.subtitle, { color: colors.onSurfaceVariant }]}
                    numberOfLines={1}
                  >
                    {subtitle}
                  </Text>
                ) : null}
              </View>
              <View style={styles.headerActions}>
                {headerRight}
                <TouchableOpacity
                  onPress={onClose}
                  style={styles.closeBtn}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Close sheet"
                >
                  <X size={20} color={colors.onSurfaceVariant} />
                </TouchableOpacity>
              </View>
            </View>
          )}
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.42)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: m3Shape.extraLarge,
    borderTopRightRadius: m3Shape.extraLarge,
    overflow: 'hidden',
    paddingBottom: Platform.OS === 'ios' ? 20 : 8,
  },
  handleWrap: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 6,
  },
  handle: {
    width: 32,
    height: 4,
    borderRadius: m3Shape.full,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  headerText: {
    flex: 1,
  },
  title: {
    ...m3Type.titleMedium,
    fontFamily: fonts.semiBold,
  },
  subtitle: {
    ...m3Type.bodySmall,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  closeBtn: {
    width: 48,
    height: 48,
    borderRadius: m3Shape.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -8,
  },
});
