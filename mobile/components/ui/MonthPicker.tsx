import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { colors, radius } from '@/constants/theme';
import { parseDateKey, shiftMonth } from '@/utils/dates';

export function MonthPicker({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  const current = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
  const label = parseDateKey(`${month}-01`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 4 }}>
      <Pressable accessibilityLabel="Previous month" onPress={() => onChange(shiftMonth(month, -1))} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontSize: 20 }}>‹</Text>
      </Pressable>
      <Text style={{ fontWeight: '700', color: colors.foreground }}>{label}</Text>
      <Pressable accessibilityLabel="Next month" disabled={month >= current} onPress={() => onChange(shiftMonth(month, 1))} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: month >= current ? 0.35 : 1 }}>
        <Text style={{ fontSize: 20 }}>›</Text>
      </Pressable>
    </View>
  );
}
