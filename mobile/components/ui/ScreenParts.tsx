import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '@/constants/theme';

export function TextField({ label, error, secure, ...props }: TextInputProps & { label: string; error?: string; secure?: boolean }) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: colors.foreground, fontSize: 13, fontWeight: '600' }}>{label}</Text>
      <View style={{ borderWidth: 1, borderColor: error ? colors.expense : colors.border, borderRadius: radius.md, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center' }}>
        <TextInput {...props} secureTextEntry={secure ? !visible : false} style={{ flex: 1, minHeight: 48, paddingHorizontal: 12, color: colors.foreground }} placeholderTextColor={colors.muted} />
        {secure && <Pressable accessibilityLabel={visible ? 'Hide password' : 'Show password'} onPress={() => setVisible(!visible)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.muted} />
        </Pressable>}
      </View>
      {!!error && <Text style={{ color: colors.expense, fontSize: 12 }}>{error}</Text>}
    </View>
  );
}

export function SegmentedControl({ options, value, onChange }: { options: string[]; value: string; onChange: (value: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: colors.mutedBg, padding: 4, borderRadius: radius.md }}>
      {options.map((option) => (
        <Pressable key={option} accessibilityRole="button" onPress={() => onChange(option)} style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: value === option ? colors.white : 'transparent' }}>
          <Text style={{ color: value === option ? colors.foreground : colors.muted, fontWeight: value === option ? '700' : '500', fontSize: 13 }}>{option}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function ProgressBar({ value, status = 'ok' }: { value: number; status?: 'ok' | 'warning' | 'exceeded' }) {
  const color = status === 'exceeded' ? colors.expense : status === 'warning' ? colors.warning : colors.primary;
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.min(100, Math.round(value)) }} style={{ height: 8, borderRadius: 999, backgroundColor: colors.mutedBg, overflow: 'hidden' }}>
      <View style={{ height: '100%', width: `${Math.min(100, value)}%`, backgroundColor: color }} />
    </View>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={{ backgroundColor: '#FEF2F2', borderRadius: radius.md, borderWidth: 1, borderColor: '#FECACA', padding: 12, gap: 8 }}>
      <Text style={{ color: '#B91C1C' }}>{message}</Text>
      {onRetry && <Pressable accessibilityRole="button" onPress={onRetry}><Text style={{ color: '#B91C1C', fontWeight: '700' }}>Retry</Text></Pressable>}
    </View>
  );
}

export function EmptyState({ title, message }: { title: string; message?: string }) {
  return <View style={{ alignItems: 'center', paddingVertical: 32, gap: 6 }}>
    <Text style={{ color: colors.foreground, fontWeight: '700', fontSize: 16 }}>{title}</Text>
    {!!message && <Text style={{ color: colors.muted, textAlign: 'center' }}>{message}</Text>}
  </View>;
}

export function Skeleton({ height = 80 }: { height?: number }) {
  return <View style={{ height, borderRadius: radius.xl, backgroundColor: colors.mutedBg, marginBottom: 12 }} />;
}

export function FloatingAddButton({ onPress, label = 'Quick add' }: { onPress: () => void; label?: string }) {
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" onPress={onPress} style={{ position: 'absolute', right: 20, bottom: 24, minHeight: 56, borderRadius: 28, backgroundColor: colors.primary, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, elevation: 5 }}>
      <Text style={{ color: colors.white, fontSize: 20, lineHeight: 22 }}>+</Text>
      <Text style={{ color: colors.white, fontWeight: '800' }}>{label}</Text>
    </Pressable>
  );
}
