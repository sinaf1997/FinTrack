import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { useAuth } from '@/context/AuthContext';
import { changePassword } from '@/api/resources';
import { TextField, ErrorBanner } from '@/components/ui/ScreenParts';
import { Button } from '@/components/ui/Button';
import { colors } from '@/constants/theme';

export default function ProfileScreen() {
  const { user, updateUser, logout } = useAuth();
  const router = useRouter();
  const [name, setName] = useState(user?.name ?? '');
  const [currency, setCurrency] = useState(user?.currency ?? 'ETB');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const saveProfile = async () => {
    if (!name.trim()) { setError('Name is required'); return; }
    try { await updateUser({ name: name.trim(), currency }); setMessage('Profile updated'); setError(''); }
    catch (requestError: unknown) { setError((requestError as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Could not update profile'); }
  };
  const savePassword = async () => {
    if (newPassword.length < 8) { setError('New password must be at least 8 characters'); return; }
    if (newPassword !== confirm) { setError('Passwords do not match'); return; }
    try { await changePassword({ currentPassword, newPassword }); setCurrentPassword(''); setNewPassword(''); setConfirm(''); setMessage('Password changed'); setError(''); }
    catch (requestError: unknown) { setError((requestError as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Could not change password'); }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ title: 'Profile', headerShown: true }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
        {!!error && <ErrorBanner message={error} />}
        {!!message && <View style={{ backgroundColor: '#ECFDF5', borderRadius: 12, padding: 12 }}><Text style={{ color: colors.primaryDark }}>{message}</Text></View>}
        <TextField label="Name" value={name} onChangeText={setName} />
        <View><Text style={{ color: colors.foreground, fontSize: 13, fontWeight: '600', marginBottom: 6 }}>Email</Text><TextField label="" value={user?.email ?? ''} editable={false} /></View>
        <Text style={{ color: colors.foreground, fontWeight: '700' }}>Currency</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {['ETB', 'USD', 'EUR', 'GBP'].map((code) => (
            <Pressable key={code} onPress={() => setCurrency(code)} style={{ flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: currency === code ? colors.primary : colors.border, backgroundColor: currency === code ? '#ECFDF5' : colors.white, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: currency === code ? colors.primaryDark : colors.foreground, fontWeight: '700' }}>{code}</Text></Pressable>
          ))}
        </View>
        <Button title="Save profile" onPress={() => void saveProfile()} />
        <Text style={{ color: colors.foreground, fontSize: 16, fontWeight: '800', marginTop: 8 }}>Change password</Text>
        <TextField label="Current password" value={currentPassword} onChangeText={setCurrentPassword} secure />
        <TextField label="New password" value={newPassword} onChangeText={setNewPassword} secure />
        <TextField label="Confirm new password" value={confirm} onChangeText={setConfirm} secure />
        <Button title="Change password" variant="secondary" onPress={() => void savePassword()} />
        <Button title="Log out" variant="danger" onPress={() => Alert.alert('Log out?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Log out', style: 'destructive', onPress: async () => { await logout(); router.replace('/(auth)/login'); } }])} />
        <Text style={{ color: colors.muted, textAlign: 'center', marginTop: 8 }}>FinTrack Mobile {Constants.expoConfig?.version ?? '1.0.0'}</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
