import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/theme';

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: colors.primary,
      tabBarInactiveTintColor: colors.muted,
      tabBarStyle: { backgroundColor: colors.white, borderTopColor: colors.border, height: 68, paddingTop: 6, paddingBottom: 8 },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Overview', tabBarIcon: ({ color, size }) => <Ionicons name="grid-outline" size={size} color={typeof color === 'string' ? color : colors.muted} /> }} />
      <Tabs.Screen name="transactions" options={{ title: 'Transactions', tabBarIcon: ({ color, size }) => <Ionicons name="swap-horizontal-outline" size={size} color={typeof color === 'string' ? color : colors.muted} /> }} />
      <Tabs.Screen name="budgets" options={{ title: 'Budgets', tabBarIcon: ({ color, size }) => <Ionicons name="pie-chart-outline" size={size} color={typeof color === 'string' ? color : colors.muted} /> }} />
      <Tabs.Screen name="savings" options={{ title: 'Savings', tabBarIcon: ({ color, size }) => <Ionicons name="wallet-outline" size={size} color={typeof color === 'string' ? color : colors.muted} /> }} />
      <Tabs.Screen name="assistant" options={{ title: 'Assistant', tabBarIcon: ({ color, size }) => <Ionicons name="sparkles-outline" size={size} color={typeof color === 'string' ? color : colors.muted} /> }} />
    </Tabs>
  );
}
