import React from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/theme';

export function CategoryIcon({ name, size = 40 }: { name: string; size?: number }) {
  const lower = name.toLowerCase();
  let icon: keyof typeof Ionicons.glyphMap = 'ellipsis-horizontal';
  if (/food|restaurant|dining|meal/.test(lower)) icon = 'restaurant-outline';
  else if (/transport|fuel|taxi|car/.test(lower)) icon = 'car-outline';
  else if (/rent|housing|home/.test(lower)) icon = 'home-outline';
  else if (/shop|cloth/.test(lower)) icon = 'bag-outline';
  else if (/health|medical/.test(lower)) icon = 'medkit-outline';
  else if (/entertain|movie/.test(lower)) icon = 'film-outline';
  else if (/salary|income|pay/.test(lower)) icon = 'cash-outline';
  else if (/bill|utility/.test(lower)) icon = 'receipt-outline';
  else if (/education|learn/.test(lower)) icon = 'school-outline';
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#ECFDF5', alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={size * 0.48} color={colors.primaryDark} />
    </View>
  );
}
