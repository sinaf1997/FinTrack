import React, { useState } from 'react';
import { Alert, Modal, Pressable, Text, TextInput, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { getSavings, getSavingsGoal, createSavingsGoal, updateSavingsGoal, deleteSavingsGoal, createContribution, deleteContribution } from '@/api/savings';
import type { SavingsGoal } from '@/types';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { ProgressBar, EmptyState, ErrorBanner, Skeleton, FloatingAddButton } from '@/components/ui/ScreenParts';
import { Button } from '@/components/ui/Button';
import { DatePickerField } from '@/components/ui/DatePickerField';
import { formatAmount } from '@/utils/format';
import { parseDateKey, toDateKey } from '@/utils/dates';
import { colors, radius } from '@/constants/theme';
import * as Haptics from 'expo-haptics';

export default function SavingsScreen() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const data = useQuery({ queryKey: ['savings'], queryFn: getSavings });
  const [modal, setModal] = useState<{ goal?: SavingsGoal; mode: 'goal' | 'contribution' | 'history' } | null>(null);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date());
  const [historyId, setHistoryId] = useState('');
  const history = useQuery({ queryKey: ['savings-goal', historyId], queryFn: () => getSavingsGoal(historyId), enabled: !!historyId });
  const currency = user?.currency ?? 'ETB';
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const openGoal = (goal?: SavingsGoal) => {
    setName(goal?.name ?? '');
    setTarget(goal ? String(goal.targetAmount) : '');
    setDate(goal?.targetDate ? parseDateKey(goal.targetDate) : new Date());
    setModal({ goal, mode: 'goal' });
  };
  const openContribution = (goal: SavingsGoal) => {
    setAmount(''); setDate(new Date()); setModal({ goal, mode: 'contribution' });
  };
  const saveGoal = async () => {
    const numeric = Number(target);
    if (!name.trim() || name.length > 100 || !numeric || numeric <= 0) return;
    try {
      const input = { name: name.trim(), targetAmount: numeric, targetDate: date ? toDateKey(date) : null };
      if (modal?.goal) await updateSavingsGoal(modal.goal.id, input);
      else await createSavingsGoal(input);
      setModal(null); await queryClient.invalidateQueries({ queryKey: ['savings'] }); await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch { Alert.alert('Error', 'Could not save the goal.'); }
  };
  const saveContribution = async () => {
    const numeric = Number(amount);
    if (!modal?.goal || !numeric || numeric <= 0) return;
    try {
      await createContribution(modal.goal.id, { amount: numeric, contributedAt: date.toISOString(), storageMethod: 'cash' });
      setModal(null); await queryClient.invalidateQueries({ queryKey: ['savings'] }); await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch { Alert.alert('Error', 'Could not add money.'); }
  };

  return (
    <Screen refreshing={data.isFetching} onRefresh={() => void data.refetch()}>
      <Text style={{ color: colors.foreground, fontSize: 24, fontWeight: '900', marginBottom: 12 }}>Savings</Text>
      {data.isLoading ? <><Skeleton /><Skeleton /><Skeleton /></> : data.isError ? <ErrorBanner message="Unable to load savings." onRetry={() => void data.refetch()} /> : data.data && (
        <>
          <Card style={{ marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
              <View><Text style={{ color: colors.muted, fontSize: 11 }}>Total saved</Text><Text style={{ color: colors.savings, fontWeight: '900' }}>{formatAmount(data.data.totals.saved, currency)}</Text></View>
              <View><Text style={{ color: colors.muted, fontSize: 11 }}>Target</Text><Text style={{ color: colors.foreground, fontWeight: '900' }}>{formatAmount(data.data.totals.target, currency)}</Text></View>
              <View><Text style={{ color: colors.muted, fontSize: 11 }}>Goals</Text><Text style={{ color: colors.foreground, fontWeight: '900' }}>{data.data.totals.goalsCount}</Text></View>
            </View>
          </Card>
          {data.data.goals.length ? data.data.goals.map((goal) => (
            <Card key={goal.id} style={{ marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: colors.foreground, fontSize: 16, fontWeight: '800' }}>{goal.name}</Text>
                {goal.completed ? <Text style={{ color: colors.primary, backgroundColor: '#D1FAE5', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 4, fontSize: 11, fontWeight: '800' }}>Completed</Text> : null}
              </View>
              <View style={{ marginVertical: 10 }}><ProgressBar value={goal.percent} /></View>
              <Text style={{ color: colors.muted, fontSize: 12 }}>{formatAmount(goal.saved, currency)} of {formatAmount(goal.targetAmount, currency)}</Text>
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>{goal.remaining > 0 ? `${formatAmount(goal.remaining, currency)} to go` : 'Goal reached'}</Text>
              {goal.targetDate && <Text style={{ color: colors.warning, fontSize: 12, marginTop: 4 }}>{goal.daysLeft !== null ? `${goal.daysLeft} days left` : 'Target date passed'}</Text>}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <Pressable accessibilityRole="button" onPress={() => openContribution(goal)} style={{ flex: 1, minHeight: 44, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.white, fontWeight: '800' }}>Add money</Text></Pressable>
                <Pressable accessibilityRole="button" onPress={() => { setHistoryId(goal.id); setModal({ goal, mode: 'history' }); }} style={{ flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.foreground, fontWeight: '700' }}>History</Text></Pressable>
                <Pressable accessibilityLabel="Edit goal" onPress={() => openGoal(goal)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.primary, fontWeight: '800' }}>Edit</Text></Pressable>
              </View>
            </Card>
          )) : <EmptyState title="Create your first goal" />}
        </>
      )}
      <FloatingAddButton label="+ Goal" onPress={() => openGoal()} />
      <Modal visible={!!modal} transparent animationType="slide" onRequestClose={() => setModal(null)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(15,23,42,.35)', justifyContent: 'flex-end' }} onPress={() => setModal(null)}>
          <Pressable style={{ backgroundColor: colors.white, padding: 20, borderTopLeftRadius: 20, borderTopRightRadius: 20, gap: 12, maxHeight: '80%' }} onPress={() => undefined}>
            {modal?.mode === 'goal' && <>
              <Text style={{ color: colors.foreground, fontSize: 18, fontWeight: '900' }}>{modal.goal ? 'Edit goal' : 'Create goal'}</Text>
              <TextInput value={name} onChangeText={setName} placeholder="Goal name" placeholderTextColor={colors.muted} maxLength={100} style={{ minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12 }} />
              <TextInput value={target} onChangeText={setTarget} keyboardType="decimal-pad" placeholder="Target amount" placeholderTextColor={colors.muted} style={{ minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12 }} />
              <DatePickerField label="Target date" value={date} mode="date" minimumDate={today} onChange={setDate} />
              <Button title="Save" onPress={() => void saveGoal()} />
              {modal.goal && <Button title="Delete goal" variant="danger" onPress={() => Alert.alert('Delete goal?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: async () => { await deleteSavingsGoal(modal.goal!.id); setModal(null); await queryClient.invalidateQueries(); await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } }])} />}
            </>}
            {modal?.mode === 'contribution' && <>
              <Text style={{ color: colors.foreground, fontSize: 18, fontWeight: '900' }}>Add money</Text>
              <TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="Amount" placeholderTextColor={colors.muted} style={{ minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 12 }} />
              <DatePickerField label="Date and time" value={date} mode="datetime" onChange={setDate} />
              <Button title="Add money" onPress={() => void saveContribution()} />
            </>}
            {modal?.mode === 'history' && <>
              <Text style={{ color: colors.foreground, fontSize: 18, fontWeight: '900' }}>Contribution history</Text>
              {history.data?.contributions.map((item) => (
                <View key={item.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 8 }}>
                  <View><Text style={{ color: colors.foreground, fontWeight: '700' }}>{formatAmount(item.amount, currency)}</Text><Text style={{ color: colors.muted, fontSize: 12 }}>{new Date(item.contributedAt).toLocaleString()}</Text></View>
                  <Pressable accessibilityLabel="Delete contribution" onPress={() => Alert.alert('Delete contribution?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: async () => { await deleteContribution(modal.goal!.id, item.id); await history.refetch(); await queryClient.invalidateQueries({ queryKey: ['savings'] }); await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } }])} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.expense }}>Delete</Text></Pressable>
                </View>
              )) ?? <EmptyState title="No contributions" />}
            </>}
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}
