import React from 'react';
import { ActivityIndicator, Pressable, Text, type ViewStyle } from 'react-native';
import { colors, radius } from '@/constants/theme';

export function Button({ title, onPress, variant = 'primary', loading, disabled, style }: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const background = variant === 'danger' ? colors.expense : variant === 'secondary' ? colors.white : colors.primary;
  const color = variant === 'secondary' ? colors.foreground : colors.white;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [{
        minHeight: 48,
        borderRadius: radius.md,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: background,
        borderWidth: variant === 'secondary' ? 1 : 0,
        borderColor: colors.border,
        opacity: pressed || disabled ? 0.7 : 1,
      }, style]}
    >
      {loading ? <ActivityIndicator color={color} /> : <Text style={{ color, fontWeight: '700' }}>{title}</Text>}
    </Pressable>
  );
}
