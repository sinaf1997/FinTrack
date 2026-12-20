import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { forgotPassword } from '@/api/auth';
import { TextField, ErrorBanner } from '@/components/ui/ScreenParts';
import { Button } from '@/components/ui/Button';
import { getErrorMessage } from '@/api/client';
import { colors } from '@/constants/theme';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const submit = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError('Enter a valid email'); return; }
    setLoading(true); setError('');
    try { setMessage((await forgotPassword(email.trim())).message); }
    catch (requestError: unknown) { setError(getErrorMessage(requestError)); }
    finally { setLoading(false); }
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 24, gap: 16 }} keyboardShouldPersistTaps="handled">
          <Text style={{ color: colors.foreground, fontSize: 22, fontWeight: '800' }}>Reset password</Text>
          {!!error && <ErrorBanner message={error} />}
          {!!message && <View style={{ backgroundColor: '#ECFDF5', padding: 12, borderRadius: 12 }}><Text style={{ color: colors.primaryDark }}>{message}</Text></View>}
          <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
          <Button title="Send reset link" onPress={() => void submit()} loading={loading} />
          <Link href="/(auth)/login" asChild><Pressable accessibilityRole="button" style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.muted }}>Back to sign in</Text></Pressable></Link>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
