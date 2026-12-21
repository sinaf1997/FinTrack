import React, { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { colors, radius } from '@/constants/theme';
import { parseDateKey, shiftMonth } from '@/utils/dates';

const months = Array.from({ length: 12 }, (_, index) =>
  new Date(2020, index, 1).toLocaleDateString('en-US', { month: 'long' }),
);

function monthKey(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

export function MonthPicker({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  const [visible, setVisible] = useState(false);
  const [year, setYear] = useState(Number(month.slice(0, 4)));
  const current = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
  const label = parseDateKey(`${month}-01`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

  const open = () => {
    setYear(Number(month.slice(0, 4)));
    setVisible(true);
  };

  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 4 }}>
        <Pressable accessibilityLabel="Previous month" onPress={() => onChange(shiftMonth(month, -1))} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 20 }}>‹</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Choose month, currently ${label}`} onPress={open} style={{ minHeight: 44, minWidth: 112, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontWeight: '700', color: colors.foreground }}>{label}</Text>
        </Pressable>
        <Pressable accessibilityLabel="Next month" disabled={month >= current} onPress={() => onChange(shiftMonth(month, 1))} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: month >= current ? 0.35 : 1 }}>
          <Text style={{ fontSize: 20 }}>›</Text>
        </Pressable>
      </View>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
        <View style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Pressable accessibilityLabel="Close month picker" onPress={() => setVisible(false)} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(15,23,42,.35)' }} />
          <View style={{ backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 28 }}>
            <View style={{ alignSelf: 'center', width: 44, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 12 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <Pressable accessibilityLabel="Previous year" onPress={() => setYear((value) => value - 1)} style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 22, color: colors.foreground }}>‹</Text>
              </Pressable>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.foreground }}>{year}</Text>
              <Pressable accessibilityLabel="Next year" disabled={year >= Number(current.slice(0, 4))} onPress={() => setYear((value) => value + 1)} style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: year >= Number(current.slice(0, 4)) ? 0.35 : 1 }}>
                <Text style={{ fontSize: 22, color: colors.foreground }}>›</Text>
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {months.map((name, index) => {
                const key = monthKey(year, index);
                const selected = key === month;
                const disabled = key > current;
                return (
                  <Pressable
                    key={name}
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled }}
                    disabled={disabled}
                    onPress={() => {
                      onChange(key);
                      setVisible(false);
                    }}
                    style={{ width: '33.333%', minHeight: 56, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <View style={{ minWidth: 64, minHeight: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, backgroundColor: selected ? colors.primary : 'transparent' }}>
                      <Text style={{ color: selected ? colors.white : disabled ? '#CBD5E1' : colors.foreground, fontWeight: selected ? '800' : '600' }}>
                        {name.slice(0, 3)}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <Pressable accessibilityRole="button" onPress={() => setVisible(false)} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 8 }}>
              <Text style={{ color: colors.muted, fontWeight: '700' }}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}
