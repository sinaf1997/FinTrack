import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { createTransaction, listCategories } from '@/api/resources';
import type { Category } from '@/types';
import { Button } from '@/components/ui/Button';
import { colors, radius } from '@/constants/theme';

export default function QuickAddScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    void listCategories('expense').then((items) => { setCategories(items); setCategoryId(items[0]?.id ?? ''); }).catch(() => setCategories([]));
  }, []);

  const save = async () => {
    const numeric = Number(amount);
    if (!numeric || numeric <= 0 || !/^\d+(\.\d{1,2})?$/.test(amount)) { setError('Enter a valid amount with at most 2 decimals'); return; }
    try {
      await createTransaction({ type: 'expense', amount: numeric, categoryId: categoryId || null, description: description.trim() || null });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await queryClient.invalidateQueries();
      router.back();
    } catch (requestError: unknown) {
      setError((requestError as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Could not save expense');
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: 'rgba(15,23,42,.25)', justifyContent: 'flex-end' }}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 14, maxHeight: '85%' }}>
        <View style={{ alignItems: 'center' }}><View style={{ width: 44, height: 4, borderRadius: 2, backgroundColor: colors.border }} /></View>
        <Text style={{ color: colors.foreground, fontSize: 20, fontWeight: '900', textAlign: 'center' }}>Quick expense</Text>
        {!!error && <Text style={{ color: colors.expense, textAlign: 'center' }}>{error}</Text>}
        <TextInput autoFocus value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={colors.border} style={{ fontSize: 44, fontWeight: '900', textAlign: 'center', color: colors.foreground, minHeight: 64 }} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {categories.slice(0, 10).map((category) => (
            <Pressable key={category.id} onPress={() => setCategoryId(category.id)} style={{ minHeight: 44, borderRadius: radius.pill, borderWidth: 1, borderColor: categoryId === category.id ? colors.primary : colors.border, backgroundColor: categoryId === category.id ? '#ECFDF5' : colors.white, paddingHorizontal: 14, justifyContent: 'center' }}><Text style={{ color: categoryId === category.id ? colors.primaryDark : colors.foreground, fontWeight: '700' }}>{category.name}</Text></Pressable>
          ))}
          {categories.length > 10 && <Pressable onPress={() => router.push('/transaction-form')} style={{ minHeight: 44, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, justifyContent: 'center' }}><Text style={{ color: colors.muted }}>More</Text></Pressable>}
        </ScrollView>
        <TextInput value={description} onChangeText={setDescription} maxLength={200} placeholder="Description" placeholderTextColor={colors.muted} style={{ minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12 }} />
        <Button title="Save" onPress={() => void save()} />
        <Pressable accessibilityRole="button" onPress={() => router.replace({ pathname: '/transaction-form', params: { type: 'expense', amount, categoryId, description } })} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.primary, fontWeight: '700' }}>More details</Text></Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
