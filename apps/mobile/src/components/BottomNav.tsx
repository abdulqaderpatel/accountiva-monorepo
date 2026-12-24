import React from 'react';
import { View, TouchableOpacity, Text, StyleSheet, Platform } from 'react-native';
import { LayoutDashboard, FileText, Plus, Users, Settings } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';
import { fonts, m3Shape, m3Type } from '../theme/typography';
import { useKeyboard } from '../hooks/useKeyboard';

export type ScreenType =
  | 'dashboard'
  | 'items'
  | 'invoices'
  | 'create_invoice'
  | 'customers'
  | 'estimates'
  | 'credit_notes'
  | 'expenses'
  | 'bills'
  | 'vendors'
  | 'reports'
  | 'settings'
  | 'notifications';

interface BottomNavProps {
  currentScreen: ScreenType;
  onSelectScreen: (screen: ScreenType) => void;
}

const NAV_ITEMS: Array<{
  key: ScreenType;
  label: string;
  icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
}> = [
  { key: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { key: 'invoices', label: 'Invoices', icon: FileText },
  { key: 'customers', label: 'Customers', icon: Users },
  { key: 'settings', label: 'Settings', icon: Settings },
];

export function BottomNav({ currentScreen, onSelectScreen }: BottomNavProps) {
  const { colors } = useTheme();
  const { isKeyboardVisible } = useKeyboard();

  if (isKeyboardVisible || currentScreen === 'create_invoice') {
    return null;
  }

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      {/* Material Design 3 Floating Action Button (FAB) */}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Create invoice"
        activeOpacity={0.85}
        onPress={() => onSelectScreen('create_invoice')}
        style={[
          styles.fab,
          {
            backgroundColor: colors.primary,
            shadowColor: '#000',
          },
        ]}
      >
        <Plus size={24} color={colors.primaryForeground} strokeWidth={2.25} />
      </TouchableOpacity>

      {/* Material Design 3 Navigation Bar */}
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.surfaceContainer,
            borderTopColor: colors.outlineVariant,
          },
        ]}
      >
        {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
          const isActive = currentScreen === key;
          return (
            <TouchableOpacity
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              style={styles.navItem}
              onPress={() => onSelectScreen(key)}
              activeOpacity={0.75}
            >
              <View
                style={[
                  styles.indicator,
                  isActive && { backgroundColor: colors.secondaryContainer },
                ]}
              >
                <Icon
                  size={22}
                  color={isActive ? colors.onSecondaryContainer : colors.onSurfaceVariant}
                  strokeWidth={isActive ? 2.2 : 1.75}
                />
              </View>
              <Text
                numberOfLines={1}
                style={[
                  styles.label,
                  {
                    color: isActive ? colors.onSurface : colors.onSurfaceVariant,
                    fontFamily: isActive ? fonts.semiBold : fonts.medium,
                  },
                ]}
              >
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
  },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 92,
    width: 56,
    height: 56,
    borderRadius: m3Shape.large,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.22,
        shadowRadius: 8,
      },
      android: {
        elevation: 4,
      },
      default: {
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.18,
        shadowRadius: 8,
      },
    }),
  },
  container: {
    flexDirection: 'row',
    height: 76,
    borderTopWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
    paddingTop: 6,
    paddingBottom: 8,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
  },
  indicator: {
    width: 64,
    height: 32,
    borderRadius: m3Shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    ...m3Type.labelMedium,
    marginTop: 4,
  },
});
