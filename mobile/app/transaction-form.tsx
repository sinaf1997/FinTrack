import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { listCategories, createTransaction, updateTransaction, deleteTransaction, listTransactions } from '@/api/resources';
import type { Category, TransactionType } from '@/types';
import { TextField, SegmentedControl } from '@/components/ui/ScreenParts';
import { Button } from '@/components/ui/Button';
import { colors, radius } from '@/constants/theme';

const paymentMethods = ['Cash', 'Mobile Money', 'Bank Transfer', 'Card', 'Other'];

export default function TransactionFormScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; type?: string; amount?: string; categoryId?: string; description?: string }>();
  const queryClient = useQueryClient();
  const [type, setType] = useState<TransactionType>((params.type as TransactionType) ?? 'expense');
  const [amount, setAmount] = useState(params.amount ?? '');
  const [categoryId, setCategoryId] = useState(params.categoryId ?? '');
  const [source, setSource] = useState('');
  const [description, setDescription] = useState(params.description ?? '');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [account, setAccount] = useState('');
  const [notes, setNotes] = useState('');
  const [occurredAt, setOccurredAt] = useState(new Date());
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    void listCategories(type).then(setCategories).catch(() => setCategories([]));
  }, [type]);
  useEffect(() => {
    if (!params.id) return;
    void listTransactions({ page: 1, limit: 100 }).then((result) => {
      const transaction = result.items.find((item) => item.id === params.id);
      if (!transaction) return;
      setType(transaction.type); setAmount(String(transaction.amount)); setCategoryId(transaction.categoryId ?? '');
      setSource(transaction.source ?? ''); setDescription(transaction.description ?? ''); setPaymentMethod(transaction.paymentMethod ?? 'Cash');
      setAccount(transaction.account ?? ''); setNotes(transaction.notes ?? ''); setOccurredAt(new Date(transaction.occurredAt));
    }).catch(() => undefined);
  }, [params.id]);

  const save = async () => {
    const numeric = Number(amount);
    if (!numeric || numeric <= 0 || !/^\d+(\.\d{1,2})?$/.test(amount)) { setError('Enter a valid amount with at most 2 decimals'); return; }
    if (description.length > 200 || notes.length > 500) { setError('Description or notes are too long'); return; }
    try {
      const payload = {
        type, amount: numeric, categoryId: categoryId || null, source: type === 'income' ? source || null : null,
        description: description || null, paymentMethod: paymentMethod || null, account: account || null, notes: notes || null,
        occurredAt: occurredAt.toISOString(),
      };
      if (params.id) await updateTransaction(params.id, payload);
      else await createTransaction(payload);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await queryClient.invalidateQueries();
      router.back();
    } catch (requestError: unknown) {
      setError((requestError as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Could not save transaction');
    }
  };
  const remove = () => {
    if (!params.id) return;
    Alert.alert('Delete transaction?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        await deleteTransaction(params.id as string); await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); await queryClient.invalidateQueries(); router.back();
      } },
    ]);
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ title: params.id ? 'Edit transaction' : 'Add transaction', headerShown: true }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
        {!!error && <Text style={{ color: colors.expense }}>{error}</Text>}
        {!params.id && <SegmentedControl options={['income', 'expense']} value={type} onChange={(value) => setType(value as TransactionType)} />}
        <TextField label="Amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
        <Text style={{ color: colors.foreground, fontWeight: '700' }}>Category</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {categories.map((category) => (
            <Pressable key={category.id} onPress={() => setCategoryId(category.id)} style={{ minHeight: 44, borderRadius: radius.pill, borderWidth: 1, borderColor: categoryId === category.id ? colors.primary : colors.border, backgroundColor: categoryId === category.id ? '#ECFDF5' : colors.white, paddingHorizontal: 12, justifyContent: 'center' }}><Text style={{ color: categoryId === category.id ? colors.primaryDark : colors.foreground }}>{category.name}</Text></Pressable>
          ))}
        </View>
        {type === 'income' && <TextField label="Source" value={source} onChangeText={setSource} />}
        <TextField label="Description" value={description} onChangeText={setDescription} maxLength={200} />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}><Text style={{ color: colors.foreground, marginBottom: 6, fontWeight: '700' }}>Date</Text><DateTimePicker value={occurredAt} mode="date" onChange={(_, next) => next && setOccurredAt(next)} /></View>
          <View style={{ flex: 1 }}><Text style={{ color: colors.foreground, marginBottom: 6, fontWeight: '700' }}>Time</Text><DateTimePicker value={occurredAt} mode="time" onChange={(_, next) => next && setOccurredAt(next)} /></View>
        </View>
        <Text style={{ color: colors.foreground, fontWeight: '700' }}>Payment method</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {paymentMethods.map((method) => (
            <Pressable key={method} onPress={() => setPaymentMethod(method)} style={{ minHeight: 44, borderRadius: radius.pill, borderWidth: 1, borderColor: paymentMethod === method ? colors.primary : colors.border, backgroundColor: paymentMethod === method ? '#ECFDF5' : colors.white, paddingHorizontal: 12, justifyContent: 'center' }}><Text style={{ color: paymentMethod === method ? colors.primaryDark : colors.foreground }}>{method}</Text></Pressable>
          ))}
        </View>
        <TextField label="Account (optional)" value={account} onChangeText={setAccount} maxLength={100} />
        <TextField label="Notes (optional)" value={notes} onChangeText={setNotes} maxLength={500} multiline />
        <Button title="Save" onPress={() => void save()} />
        {!!params.id && <Button title="Delete" variant="danger" onPress={remove} />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
