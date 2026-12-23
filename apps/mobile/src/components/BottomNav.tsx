import React from 'react';
import { View, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { LayoutDashboard, FileText, Plus, Users, Settings } from 'lucide-react-native';
import { useTheme } from '../theme/ThemeContext';
import { fonts } from '../theme/typography';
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

export function BottomNav({ currentScreen, onSelectScreen }: BottomNavProps) {
  const { colors } = useTheme();
  const { isKeyboardVisible } = useKeyboard();

  if (isKeyboardVisible || currentScreen === 'create_invoice') {
    return null;
  }

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
        },
      ]}
    >
      {/* Home / Dashboard */}
      <TouchableOpacity
        style={styles.navItem}
        onPress={() => onSelectScreen('dashboard')}
        activeOpacity={0.7}
      >
        <LayoutDashboard
          size={20}
          color={currentScreen === 'dashboard' ? colors.foreground : colors.mutedForeground}
        />
        <Text
          style={[
            styles.label,
            {
              color: currentScreen === 'dashboard' ? colors.foreground : colors.mutedForeground,
              fontWeight: currentScreen === 'dashboard' ? '600' : '400',
            },
          ]}
        >
          Home
        </Text>
      </TouchableOpacity>

      {/* Invoices */}
      <TouchableOpacity
        style={styles.navItem}
        onPress={() => onSelectScreen('invoices')}
        activeOpacity={0.7}
      >
        <FileText
          size={20}
          color={currentScreen === 'invoices' ? colors.foreground : colors.mutedForeground}
        />
        <Text
          style={[
            styles.label,
            {
              color: currentScreen === 'invoices' ? colors.foreground : colors.mutedForeground,
              fontWeight: currentScreen === 'invoices' ? '600' : '400',
            },
          ]}
        >
          Invoices
        </Text>
      </TouchableOpacity>

      {/* Center + CTA */}
      <TouchableOpacity
        style={[
          styles.centerButton,
          {
            backgroundColor: colors.primary,
          },
        ]}
        onPress={() => onSelectScreen('create_invoice')}
        activeOpacity={0.8}
      >
        <Plus size={20} color={colors.primaryForeground} strokeWidth={2.25} />
      </TouchableOpacity>

      {/* Customers */}
      <TouchableOpacity
        style={styles.navItem}
        onPress={() => onSelectScreen('customers')}
        activeOpacity={0.7}
      >
        <Users
          size={20}
          color={currentScreen === 'customers' ? colors.foreground : colors.mutedForeground}
        />
        <Text
          style={[
            styles.label,
            {
              color: currentScreen === 'customers' ? colors.foreground : colors.mutedForeground,
              fontWeight: currentScreen === 'customers' ? '600' : '400',
            },
          ]}
        >
          Customers
        </Text>
      </TouchableOpacity>

      {/* Settings */}
      <TouchableOpacity
        style={styles.navItem}
        onPress={() => onSelectScreen('settings')}
        activeOpacity={0.7}
      >
        <Settings
          size={20}
          color={currentScreen === 'settings' ? colors.foreground : colors.mutedForeground}
        />
        <Text
          style={[
            styles.label,
            {
              color: currentScreen === 'settings' ? colors.foreground : colors.mutedForeground,
              fontWeight: currentScreen === 'settings' ? '600' : '400',
            },
          ]}
        >
          Settings
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    height: 60,
    borderTopWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  label: {
    fontSize: 11,
    marginTop: 3,
    fontFamily: fonts.medium,
  },
  centerButton: {
    width: 40,
    height: 40,
    borderRadius: 8,
    borderWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 4,
  },
});

