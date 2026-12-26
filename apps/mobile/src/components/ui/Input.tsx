import React, { useState } from 'react';
import { TextInput, StyleSheet, TextInputProps, View, Text } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { fonts, m3Shape, m3Type } from '../../theme/typography';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
}

export function Input({ label, error, style, onFocus, onBlur, ...props }: InputProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);

  const borderColor = error
    ? colors.destructive
    : focused
    ? colors.primary
    : colors.outline;

  return (
    <View style={styles.container}>
      {label && (
        <Text
          style={[
            styles.label,
            {
              color: error
                ? colors.destructive
                : focused
                ? colors.primary
                : colors.onSurfaceVariant,
            },
          ]}
        >
          {label}
        </Text>
      )}
      <TextInput
        accessibilityLabel={props.accessibilityLabel ?? label}
        placeholderTextColor={colors.onSurfaceVariant}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          styles.input,
          {
            backgroundColor: colors.surfaceContainerLowest,
            borderColor,
            borderWidth: focused || error ? 1.5 : 1,
            color: colors.onSurface,
          },
          style,
        ]}
        {...props}
      />
      {error && (
        <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    marginBottom: 16,
  },
  label: {
    ...m3Type.labelMedium,
    fontFamily: fonts.medium,
    marginBottom: 6,
  },
  input: {
    minHeight: 50,
    borderRadius: m3Shape.medium,
    paddingHorizontal: 14,
    paddingVertical: 10,
    ...m3Type.bodyLarge,
    fontSize: 15,
  },
  error: {
    ...m3Type.bodySmall,
    marginTop: 4,
    fontFamily: fonts.medium,
  },
});
