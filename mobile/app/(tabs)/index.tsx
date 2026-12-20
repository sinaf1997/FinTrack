import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { LineChart, PieChart } from 'react-native-gifted-charts';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { MonthPicker } from '@/components/ui/MonthPicker';
import { FloatingAddButton } from '@/components/ui/ScreenParts';
import { ErrorBanner, Skeleton, EmptyState, ProgressBar } from '@/components/ui/ScreenParts';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { getOverview, getBudgets, listTransactions } from '@/api/resources';
import { currentMonth } from '@/utils/dates';
import { formatAmount, formatCompact, greetingByHour } from '@/utils/format';
import { colors } from '@/constants/theme';

export default function OverviewScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [month, setMonth] = useState(currentMonth());
  const overview = useQuery({ queryKey: ['overview', month], queryFn: () => getOverview(month) });
  const budgets = useQuery({ queryKey: ['budgets', month], queryFn: () => getBudgets(month) });
  const recent = useQuery({ queryKey: ['transactions', 'recent'], queryFn: () => listTransactions({ page: 1, limit: 5 }) });
  const currency = user?.currency ?? 'ETB';
  const firstName = user?.name.trim().split(/\s+/)[0] ?? 'there';
  const data = overview.data;

  const lineData = data?.cashFlow.filter((_, index) => index % 5 === 0).map((item) => ({
    value: item.income,
    label: new Date(`${item.date}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
  })) ?? [];
  const expenseData = data?.cashFlow.filter((_, index) => index % 5 === 0).map((item) => ({ value: item.expenses })) ?? [];
  const pieData = data?.spendingByCategory.slice(0, 4).map((item, index) => ({
    value: item.total, color: [colors.primary, colors.expense, colors.warning, colors.savings][index],
  })) ?? [];

  return (
    <Screen refreshing={overview.isFetching || budgets.isFetching || recent.isFetching} onRefresh={() => { void overview.refetch(); void budgets.refetch(); void recent.refetch(); }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.foreground, fontSize: 22, fontWeight: '900' }}>{greetingByHour()}, {firstName} 👋</Text>
          <Text style={{ color: colors.muted, marginTop: 4 }}>Here&apos;s what&apos;s happening today.</Text>
        </View>
        <Pressable accessibilityLabel="Open profile" onPress={() => router.push('/profile')} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#D1FAE5', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: colors.primaryDark, fontWeight: '800' }}>{firstName.charAt(0).toUpperCase()}</Text>
        </Pressable>
      </View>
      <View style={{ marginBottom: 16 }}><MonthPicker month={month} onChange={setMonth} /></View>
      {overview.isError && <ErrorBanner message="Unable to load overview." onRetry={() => void overview.refetch()} />}
      {overview.isLoading ? <><Skeleton height={154} /><Skeleton /><Skeleton height={220} /></> : data && (
        <>
          <Card style={{ backgroundColor: colors.primary, borderWidth: 0, marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <View><Text style={{ color: '#D1FAE5', fontSize: 12 }}>Total balance</Text><Text style={{ color: colors.white, fontSize: 28, fontWeight: '900', marginTop: 8 }}>{formatAmount(data.totals.balance, currency)}</Text></View>
              <Ionicons name="wallet-outline" size={24} color={colors.white} />
            </View>
            <Text style={{ color: '#D1FAE5', marginTop: 8 }}>Available this month</Text>
          </Card>
          <View style={{ flexDirection: 'row', gap: 12, marginBottom: 12 }}>
            {[{ title: 'Income', value: data.totals.income, color: colors.primary }, { title: 'Expenses', value: data.totals.expenses, color: colors.expense }].map((item) => (
              <Card key={item.title} style={{ flex: 1, padding: 14 }}>
                <Text style={{ color: colors.muted, fontSize: 12 }}>{item.title}</Text>
                <Text style={{ color: item.color, fontSize: 20, fontWeight: '900', marginTop: 6 }}>{formatAmount(item.value, currency)}</Text>
                {item.title === 'Expenses' && <Text style={{ color: colors.expense, fontSize: 11, marginTop: 4 }}>{formatAmount(data.todaySpending, currency)} spent today</Text>}
              </Card>
            ))}
          </View>
          <Card style={{ marginBottom: 12 }}>
            <Text style={{ color: colors.foreground, fontSize: 16, fontWeight: '800' }}>Cash flow</Text>
            {lineData.length ? (
              <View style={{ marginTop: 16 }}>
                <LineChart data={lineData} data2={expenseData} curved dataPointsShape="circle" dataPointsHeight={4} dataPointsWidth={4} color1={colors.primary} color2={colors.expense} thickness={2} hideRules maxValue={Math.max(...lineData.map(v => v.value), ...expenseData.map(v => v.value), 1) * 1.2} initialSpacing={12} spacing={Math.max(42, 300 / lineData.length)} />
              </View>
            ) : <EmptyState title="No activity" />}
            <Text style={{ color: colors.muted, fontSize: 12, marginTop: 12 }}>{data.totals.income >= data.totals.expenses ? 'You earned more than you spent. Nice work!' : 'You spent more than you earned this month.'}</Text>
          </Card>
          <Card style={{ marginBottom: 12 }}>
            <Text style={{ color: colors.foreground, fontSize: 16, fontWeight: '800' }}>Spending breakdown</Text>
            {pieData.length ? (
              <View style={{ alignItems: 'center', marginVertical: 12 }}>
                <PieChart data={pieData} donut radius={86} innerRadius={58} centerLabelComponent={() => <View style={{ alignItems: 'center' }}><Text style={{ fontWeight: '900', color: colors.foreground }}>{formatCompact(data.totals.expenses)}</Text></View>} />
              </View>
            ) : <EmptyState title="No expenses" />}
            {data.spendingByCategory.slice(0, 4).map((item) => (
              <View key={item.categoryId ?? item.name} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 }}>
                <Text style={{ color: colors.foreground }}>{item.name}</Text><Text style={{ color: colors.muted }}>{item.percent}%</Text>
              </View>
            ))}
            {data.spendingByCategory[0] && <Text style={{ color: colors.muted, fontSize: 12, marginTop: 8 }}>{data.spendingByCategory[0].name} is your top spending category.</Text>}
          </Card>
        </>
      )}
      <Card style={{ marginBottom: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: colors.foreground, fontSize: 16, fontWeight: '800' }}>Recent transactions</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/(tabs)/transactions')}><Text style={{ color: colors.primary, fontWeight: '700' }}>See all</Text></Pressable>
        </View>
        {recent.isLoading ? <Skeleton height={50} /> : recent.data?.items.length ? recent.data.items.map((item) => (
          <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 10 }}>
            <CategoryIcon name={item.categoryName ?? item.description ?? 'Other'} />
            <View style={{ flex: 1 }}><Text numberOfLines={1} style={{ color: colors.foreground, fontWeight: '700' }}>{item.description ?? item.source ?? item.categoryName ?? 'Transaction'}</Text><Text style={{ color: colors.muted, fontSize: 12 }}>{item.categoryName ?? 'Uncategorized'} · {new Date(item.occurredAt).toLocaleDateString()}</Text></View>
            <Text style={{ color: item.type === 'income' ? colors.income : colors.expense, fontWeight: '800' }}>{item.type === 'income' ? '+' : '-'}{formatAmount(item.amount, currency)}</Text>
          </View>
        )) : <EmptyState title="No transactions yet" />}
      </Card>
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: colors.foreground, fontSize: 16, fontWeight: '800' }}>Monthly budgets</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/(tabs)/budgets')}><Text style={{ color: colors.primary, fontWeight: '700' }}>Manage</Text></Pressable>
        </View>
        {budgets.data?.items.slice(0, 3).map((budget) => (
          <View key={budget.id} style={{ marginTop: 12, gap: 6 }}>
            <Text style={{ color: colors.foreground, fontWeight: '700' }}>{budget.categoryName}</Text>
            <ProgressBar value={budget.percent} status={budget.status} />
            <Text style={{ color: colors.muted, fontSize: 12 }}>{formatAmount(budget.spent, currency)} of {formatAmount(budget.amount, currency)}</Text>
          </View>
        )) ?? <EmptyState title="No budgets" />}
      </Card>
      <Pressable onPress={() => router.push('/(tabs)/assistant')} style={{ marginTop: 12, backgroundColor: '#ECFDF5', borderRadius: 20, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Ionicons name="sparkles-outline" size={22} color={colors.primary} /><Text style={{ flex: 1, color: colors.primaryDark, fontWeight: '700' }}>Your money has a story. Let&apos;s understand it.</Text>
      </Pressable>
      <FloatingAddButton onPress={() => router.push('/quick-add')} />
    </Screen>
  );
}
