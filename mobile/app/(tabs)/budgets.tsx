import React, { useState } from 'react';
import { Alert, Modal, Pressable, Text, TextInput, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { getBudgets, createBudget, updateBudget, deleteBudget, copyBudgets, listCategories } from '@/api/resources';
import type { Budget, Category } from '@/types';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { MonthPicker } from '@/components/ui/MonthPicker';
import { ProgressBar, EmptyState, ErrorBanner, Skeleton, FloatingAddButton } from '@/components/ui/ScreenParts';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { Button } from '@/components/ui/Button';
import { currentMonth, shiftMonth } from '@/utils/dates';
import { formatAmount } from '@/utils/format';
import { colors, radius } from '@/constants/theme';
import * as Haptics from 'expo-haptics';

export default function BudgetsScreen() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [month, setMonth] = useState(currentMonth());
  const [modal, setModal] = useState<{ budget?: Budget } | null>(null);
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const data = useQuery({ queryKey: ['budgets', month], queryFn: () => getBudgets(month) });
  const categories = useQuery({ queryKey: ['categories', 'expense'], queryFn: () => listCategories('expense') });
  const currency = user?.currency ?? 'ETB';
  const availableCategories = categories.data?.filter((category) => !data.data?.items.some((budget) => budget.categoryId === category.id)) ?? [];

  const openCreate = () => {
    setAmount('');
    setCategoryId(availableCategories[0]?.id ?? '');
    setModal({});
  };
  const save = async () => {
    const numeric = Number(amount);
    if (!numeric || numeric <= 0 || !/^\d+(\.\d{1,2})?$/.test(amount)) return;
    try {
      if (modal?.budget) await updateBudget(modal.budget.id, numeric);
      else if (categoryId) await createBudget({ categoryId, month, amount: numeric });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setModal(null);
      await queryClient.invalidateQueries({ queryKey: ['budgets'] });
      await queryClient.invalidateQueries({ queryKey: ['overview'] });
    } catch { Alert.alert('Error', 'Could not save the budget.'); }
  };

  return (
    <Screen refreshing={data.isFetching} onRefresh={() => void data.refetch()}>
      <Text style={{ color: colors.foreground, fontSize: 24, fontWeight: '900', marginBottom: 12 }}>Budgets</Text>
      <MonthPicker month={month} onChange={setMonth} />
      {data.isLoading ? <><Skeleton /><Skeleton /><Skeleton /></> :
        data.isError ? <View style={{ marginTop: 12 }}><ErrorBanner message="Unable to load budgets." onRetry={() => void data.refetch()} /></View> :
        data.data && (
          <>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              {[['Budgeted', data.data.totals.budgeted], ['Spent', data.data.totals.spent], ['Remaining', data.data.totals.remaining]].map(([label, value]) => (
                <Card key={String(label)} style={{ flex: 1, padding: 10 }}><Text style={{ color: colors.muted, fontSize: 10 }}>{label}</Text><Text numberOfLines={1} style={{ color: colors.foreground, fontWeight: '900', marginTop: 5 }}>{formatAmount(Number(value), currency)}</Text></Card>
              ))}
            </View>
            <Pressable accessibilityRole="button" onPress={async () => {
              try { await copyBudgets(shiftMonth(month, -1), month); await data.refetch(); await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch { Alert.alert('Error', 'Could not copy budgets.'); }
            }} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 10 }}><Text style={{ color: colors.primary, fontWeight: '800' }}>Copy last month</Text></Pressable>
            {data.data.items.length ? data.data.items.map((budget) => (
              <Pressable key={budget.id} onPress={() => { setAmount(String(budget.amount)); setCategoryId(budget.categoryId); setModal({ budget }); }} style={{ marginTop: 10 }}>
                <Card>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <CategoryIcon name={budget.categoryName} /><View style={{ flex: 1 }}><Text style={{ color: colors.foreground, fontWeight: '800' }}>{budget.categoryName}</Text><Text style={{ color: colors.muted, fontSize: 12 }}>{formatAmount(budget.spent, currency)} of {formatAmount(budget.amount, currency)}</Text></View>
                    <Text style={{ color: colors.muted, fontWeight: '800' }}>{budget.percent}%</Text>
                  </View>
                  <View style={{ marginTop: 10 }}><ProgressBar value={budget.percent} status={budget.status} /></View>
                  <Text style={{ color: budget.status === 'exceeded' ? colors.expense : colors.muted, fontSize: 12, marginTop: 6 }}>{budget.remaining >= 0 ? `${formatAmount(budget.remaining, currency)} left` : `Over by ${formatAmount(Math.abs(budget.remaining), currency)}`}</Text>
                </Card>
              </Pressable>
            )) : <EmptyState title="No budgets for this month" message="Add a budget to start planning." />}
          </>
        )}
      <FloatingAddButton label="+ Add budget" onPress={openCreate} />
      <Modal visible={!!modal} transparent animationType="slide" onRequestClose={() => setModal(null)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(15,23,42,.35)', justifyContent: 'flex-end' }} onPress={() => setModal(null)}>
          <Pressable style={{ backgroundColor: colors.white, padding: 20, borderTopLeftRadius: 20, borderTopRightRadius: 20, gap: 12 }} onPress={() => undefined}>
            <Text style={{ color: colors.foreground, fontSize: 18, fontWeight: '900' }}>{modal?.budget ? 'Edit budget' : 'Add budget'}</Text>
            {!modal?.budget && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{availableCategories.map((category: Category) => (
              <Pressable key={category.id} onPress={() => setCategoryId(category.id)} style={{ minHeight: 44, borderRadius: radius.pill, borderWidth: 1, borderColor: categoryId === category.id ? colors.primary : colors.border, backgroundColor: categoryId === category.id ? '#ECFDF5' : colors.white, paddingHorizontal: 12, justifyContent: 'center' }}><Text style={{ color: categoryId === category.id ? colors.primaryDark : colors.foreground }}>{category.name}</Text></Pressable>
            ))}</View>}
            <TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="Amount" placeholderTextColor={colors.muted} style={{ minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12 }} />
            <Button title="Save" onPress={() => void save()} />
            {modal?.budget && <Button title="Delete" variant="danger" onPress={() => Alert.alert('Delete budget?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: async () => { await deleteBudget(modal.budget!.id); setModal(null); await queryClient.invalidateQueries(); await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } }])} />}
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}
