import React, { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Modal, Pressable, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { listCategories, listTransactions, deleteTransaction } from '@/api/resources';
import type { Category, Transaction } from '@/types';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { SegmentedControl, EmptyState, ErrorBanner, Skeleton, FloatingAddButton } from '@/components/ui/ScreenParts';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { colors } from '@/constants/theme';
import { formatAmount } from '@/utils/format';
import { currentMonth, endOfDayISO, startOfDayISO, toDateKey } from '@/utils/dates';
import * as Haptics from 'expo-haptics';

export default function TransactionsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [type, setType] = useState('All');
  const [categoryId, setCategoryId] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('All time');
  const [categoryModal, setCategoryModal] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const currency = user?.currency ?? 'ETB';

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 400);
    return () => clearTimeout(timer);
  }, [searchInput]);
  useEffect(() => { void listCategories().then(setCategories).catch(() => setCategories([])); }, []);

  const bounds = useMemo(() => {
    const now = new Date();
    if (dateFilter === 'Today') {
      const key = toDateKey(now); return { from: startOfDayISO(key), to: endOfDayISO(key) };
    }
    if (dateFilter === '7 days') {
      const from = new Date(now); from.setDate(from.getDate() - 6);
      return { from: startOfDayISO(toDateKey(from)), to: endOfDayISO(toDateKey(now)) };
    }
    if (dateFilter === 'This month') {
      const key = currentMonth(now); return { from: startOfDayISO(`${key}-01`), to: endOfDayISO(toDateKey(now)) };
    }
    return {};
  }, [dateFilter]);

  const query = useInfiniteQuery({
    queryKey: ['transactions', type, categoryId, search, dateFilter],
    queryFn: ({ pageParam }) => listTransactions({
      type: type === 'All' ? undefined : type.toLowerCase() as 'income' | 'expense',
      categoryId: categoryId || undefined, search: search || undefined,
      from: bounds.from, to: bounds.to, page: pageParam as number, limit: 20,
    }),
    initialPageParam: 1,
    getNextPageParam: (last) => last.items.length === 20 ? last.page + 1 : undefined,
  });

  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const totals = query.data?.pages[0]?.totals ?? { income: 0, expense: 0 };
  const categoryOptions = type === 'All' ? categories : categories.filter((item) => item.type === type.toLowerCase());

  const remove = (item: Transaction) => {
    Alert.alert('Delete transaction?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await deleteTransaction(item.id);
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          await queryClient.invalidateQueries();
        } catch { Alert.alert('Error', 'Could not delete the transaction.'); }
      }},
    ]);
  };
  const openItemMenu = (item: Transaction) => Alert.alert(item.description ?? item.categoryName ?? 'Transaction', undefined, [
    { text: 'Edit', onPress: () => router.push({ pathname: '/transaction-form', params: { id: item.id } }) },
    { text: 'Delete', style: 'destructive', onPress: () => remove(item) },
    { text: 'Cancel', style: 'cancel' },
  ]);

  return (
    <Screen scroll={false}>
      <View style={{ padding: 16, gap: 10 }}>
        <Text style={{ color: colors.foreground, fontSize: 24, fontWeight: '900' }}>Transactions</Text>
        <Card style={{ padding: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
            <View><Text style={{ color: colors.muted, fontSize: 11 }}>Income</Text><Text style={{ color: colors.income, fontWeight: '900' }}>{formatAmount(totals.income, currency)}</Text></View>
            <View><Text style={{ color: colors.muted, fontSize: 11 }}>Expenses</Text><Text style={{ color: colors.expense, fontWeight: '900' }}>{formatAmount(totals.expense, currency)}</Text></View>
            <View><Text style={{ color: colors.muted, fontSize: 11 }}>Net</Text><Text style={{ color: colors.foreground, fontWeight: '900' }}>{formatAmount(totals.income - totals.expense, currency)}</Text></View>
          </View>
        </Card>
        <SegmentedControl options={['All', 'Income', 'Expense']} value={type} onChange={(value) => { setType(value); setCategoryId(''); }} />
        <TextInput value={searchInput} onChangeText={setSearchInput} placeholder="Search transactions" placeholderTextColor={colors.muted} style={{ minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, paddingHorizontal: 12 }} />
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          {['All time', 'Today', '7 days', 'This month'].map((option) => (
            <Pressable key={option} onPress={() => setDateFilter(option)} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 999, backgroundColor: dateFilter === option ? '#D1FAE5' : colors.white, borderWidth: 1, borderColor: colors.border }}><Text style={{ color: dateFilter === option ? colors.primaryDark : colors.muted, fontSize: 12, fontWeight: '700' }}>{option}</Text></Pressable>
          ))}
          <Pressable accessibilityLabel="Filter by category" onPress={() => setCategoryModal(true)} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 999, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border }}>
            <Ionicons name="options-outline" size={18} color={colors.foreground} />
          </Pressable>
        </View>
      </View>
      {query.isLoading ? <View style={{ paddingHorizontal: 16 }}><Skeleton /><Skeleton /><Skeleton /></View> :
        query.isError ? <View style={{ paddingHorizontal: 16 }}><ErrorBanner message="Unable to load transactions." onRetry={() => void query.refetch()} /></View> :
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 }}
          refreshing={query.isFetching}
          onRefresh={() => void query.refetch()}
          onEndReached={() => { if (query.hasNextPage) void query.fetchNextPage(); }}
          onEndReachedThreshold={0.4}
          ListEmptyComponent={<EmptyState title="No transactions found" />}
          renderItem={({ item }) => (
            <Pressable onPress={() => router.push({ pathname: '/transaction-form', params: { id: item.id } })} onLongPress={() => openItemMenu(item)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 12 }}>
              <CategoryIcon name={item.categoryName ?? item.description ?? 'Other'} />
              <View style={{ flex: 1 }}><Text numberOfLines={1} style={{ color: colors.foreground, fontWeight: '700' }}>{item.description ?? item.source ?? item.categoryName ?? 'Transaction'}</Text><Text style={{ color: colors.muted, fontSize: 12 }}>{item.categoryName ?? 'Uncategorized'} · {new Date(item.occurredAt).toLocaleDateString()} {new Date(item.occurredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text></View>
              <Text style={{ color: item.type === 'income' ? colors.income : colors.expense, fontWeight: '800' }}>{item.type === 'income' ? '+' : '-'}{formatAmount(item.amount, currency)}</Text>
              <Pressable accessibilityLabel="Transaction options" onPress={() => openItemMenu(item)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="ellipsis-horizontal" size={20} color={colors.muted} /></Pressable>
            </Pressable>
          )}
        />}
      <FloatingAddButton onPress={() => router.push('/quick-add')} />
      <Modal visible={categoryModal} transparent animationType="slide" onRequestClose={() => setCategoryModal(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(15,23,42,.35)', justifyContent: 'flex-end' }} onPress={() => setCategoryModal(false)}>
          <View style={{ backgroundColor: colors.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, maxHeight: '70%' }}>
            <Text style={{ fontWeight: '800', color: colors.foreground, marginBottom: 8 }}>Category</Text>
            {[{ id: '', name: 'All categories' }, ...categoryOptions].map((category) => (
              <Pressable key={category.id} onPress={() => { setCategoryId(category.id); setCategoryModal(false); }} style={{ minHeight: 48, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: colors.border }}><Text style={{ color: category.id === categoryId ? colors.primary : colors.foreground, fontWeight: category.id === categoryId ? '800' : '500' }}>{category.name}</Text></Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </Screen>
  );
}
