import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import { TextField, ErrorBanner } from '@/components/ui/ScreenParts';
import { Button } from '@/components/ui/Button';
import { colors } from '@/constants/theme';

export default function RegisterScreen() {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);
  const submit = async () => {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = 'Name is required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = 'Enter a valid email';
    if (password.length < 8) next.password = 'Password must be at least 8 characters';
    if (password !== confirm) next.confirm = 'Passwords do not match';
    setErrors(next); if (Object.keys(next).length) return;
    setLoading(true); setServerError('');
    try { await register(name.trim(), email.trim(), password); }
    catch (error: unknown) {
      const response = (error as { response?: { data?: { message?: string } } }).response;
      setServerError(response?.data?.message ?? "Can't reach the server.");
    } finally { setLoading(false); }
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 24, gap: 16 }} keyboardShouldPersistTaps="handled">
          <Text style={{ color: colors.primary, fontSize: 32, fontWeight: '900' }}>FinTrack</Text>
          <Text style={{ color: colors.foreground, fontSize: 22, fontWeight: '800' }}>Create account</Text>
          {!!serverError && <ErrorBanner message={serverError} />}
          <TextField label="Name" value={name} onChangeText={setName} error={errors.name} />
          <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" error={errors.email} />
          <TextField label="Password" value={password} onChangeText={setPassword} secure error={errors.password} />
          <TextField label="Confirm password" value={confirm} onChangeText={setConfirm} secure error={errors.confirm} />
          <Button title="Create account" onPress={() => void submit()} loading={loading} />
          <Link href="/(auth)/login" asChild><Pressable accessibilityRole="button" style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.muted }}>Back to sign in</Text></Pressable></Link>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
