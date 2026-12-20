import React, { useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, Text, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { colors, radius } from '@/constants/theme';
import { formatDateLabel, formatTime } from '@/utils/format';
import { toDateKey } from '@/utils/dates';

export type DatePickerMode = 'date' | 'time' | 'datetime';

interface DatePickerFieldProps {
  value: Date | null;
  onChange: (value: Date) => void;
  mode: DatePickerMode;
  label: string;
  minimumDate?: Date;
  maximumDate?: Date;
  error?: string;
}

function withDate(current: Date, selected: Date): Date {
  const next = new Date(current);
  next.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
  return next;
}

function withTime(current: Date, selected: Date): Date {
  const next = new Date(current);
  next.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
  return next;
}

function isWithinRange(value: Date, minimumDate?: Date, maximumDate?: Date): boolean {
  return (!minimumDate || value >= minimumDate) && (!maximumDate || value <= maximumDate);
}

function displayValue(value: Date | null, mode: DatePickerMode): string {
  if (!value) return 'Select';
  if (mode === 'date') return formatDateLabel(toDateKey(value), 'long');
  if (mode === 'time') return formatTime(value.toISOString());
  return `${formatDateLabel(toDateKey(value), 'short')} · ${formatTime(value.toISOString())}`;
}

export function DatePickerField({
  value,
  onChange,
  mode,
  label,
  minimumDate,
  maximumDate,
  error,
}: DatePickerFieldProps) {
  const [visible, setVisible] = useState(false);
  const [temporaryValue, setTemporaryValue] = useState(value ?? new Date());
  const mounted = useRef(true);
  const valueRef = useRef(value ?? new Date());

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    valueRef.current = value ?? new Date();
  }, [value]);

  const openAndroidDateStep = (originalValue: Date, isDateTime: boolean) => {
    let completed = false;
    DateTimePickerAndroid.open({
      value: originalValue,
      mode: 'date',
      minimumDate,
      maximumDate,
      onChange: (event: DateTimePickerEvent, selectedDate?: Date) => {
        if (completed) return;
        if (event.type === 'dismissed') {
          completed = true;
          return;
        }
        if (event.type !== 'set' || !selectedDate) return;
        completed = true;
        if (!mounted.current) return;
        const selectedDay = withDate(originalValue, selectedDate);
        if (!isDateTime) {
          if (isWithinRange(selectedDay, minimumDate, maximumDate)) onChange(selectedDay);
          return;
        }

        let timeStepCompleted = false;
        DateTimePickerAndroid.open({
          value: selectedDay,
          mode: 'time',
          minimumDate,
          maximumDate,
          onChange: (timeEvent: DateTimePickerEvent, selectedTime?: Date) => {
            if (timeStepCompleted) return;
            if (timeEvent.type === 'dismissed') {
              timeStepCompleted = true;
              return;
            }
            if (timeEvent.type !== 'set' || !selectedTime) return;
            timeStepCompleted = true;
            if (!mounted.current) return;
            const result = withTime(selectedDay, selectedTime);
            if (isWithinRange(result, minimumDate, maximumDate)) onChange(result);
          },
        });
      },
    });
  };

  const openAndroidTimeStep = (originalValue: Date) => {
    let completed = false;
    DateTimePickerAndroid.open({
      value: originalValue,
      mode: 'time',
      minimumDate,
      maximumDate,
      onChange: (event: DateTimePickerEvent, selectedTime?: Date) => {
        if (completed) return;
        if (event.type === 'dismissed') {
          completed = true;
          return;
        }
        if (event.type !== 'set' || !selectedTime) return;
        completed = true;
        if (!mounted.current) return;
        const result = withTime(originalValue, selectedTime);
        if (isWithinRange(result, minimumDate, maximumDate)) onChange(result);
      },
    });
  };

  const open = () => {
    const initialValue = valueRef.current;
    if (Platform.OS === 'android') {
      if (mode === 'date') openAndroidDateStep(initialValue, false);
      else if (mode === 'time') openAndroidTimeStep(initialValue);
      else openAndroidDateStep(initialValue, true);
      return;
    }
    setTemporaryValue(initialValue);
    setVisible(true);
  };

  return (
    <>
      <View>
        <Text style={{ color: colors.foreground, fontSize: 13, fontWeight: '600', marginBottom: 6 }}>{label}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${displayValue(value, mode)}`}
          onPress={open}
          style={{ minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: error ? colors.expense : colors.border, backgroundColor: colors.white, paddingHorizontal: 12, justifyContent: 'center' }}
        >
          <Text style={{ color: value ? colors.foreground : colors.muted }}>{displayValue(value, mode)}</Text>
        </Pressable>
        {!!error && <Text style={{ color: colors.expense, fontSize: 12, marginTop: 4 }}>{error}</Text>}
      </View>
      {Platform.OS === 'ios' && (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={() => setVisible(false)}>
          <View style={{ flex: 1, justifyContent: 'flex-end' }}>
            <Pressable accessibilityLabel="Close date picker" onPress={() => setVisible(false)} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(15,23,42,.35)' }} />
            <View style={{ backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 28 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                <Pressable accessibilityRole="button" onPress={() => setVisible(false)} style={{ minWidth: 64, minHeight: 44, justifyContent: 'center' }}>
                  <Text style={{ color: colors.muted, fontWeight: '700' }}>Cancel</Text>
                </Pressable>
                <Text style={{ color: colors.foreground, fontWeight: '800' }}>{label}</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    if (isWithinRange(temporaryValue, minimumDate, maximumDate)) onChange(temporaryValue);
                    setVisible(false);
                  }}
                  style={{ minWidth: 64, minHeight: 44, alignItems: 'flex-end', justifyContent: 'center' }}
                >
                  <Text style={{ color: colors.primary, fontWeight: '800' }}>Done</Text>
                </Pressable>
              </View>
              <DateTimePicker
                value={temporaryValue}
                mode={mode}
                display="spinner"
                minimumDate={minimumDate}
                maximumDate={maximumDate}
                onChange={(event, selectedDate) => {
                  if (event.type === 'set' && selectedDate && mounted.current) setTemporaryValue(selectedDate);
                }}
              />
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}
