import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import { TextField } from '@/components/ui/ScreenParts';
import { Button } from '@/components/ui/Button';
import { ErrorBanner } from '@/components/ui/ScreenParts';
import { colors } from '@/constants/theme';

export default function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const next: { email?: string; password?: string } = {};
    if (!email.trim()) next.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) next.email = 'Enter a valid email';
    if (!password) next.password = 'Password is required';
    setErrors(next);
    if (Object.keys(next).length) return;
    setLoading(true); setServerError('');
    try { await login(email.trim(), password); }
    catch (error: unknown) {
      const response = (error as { response?: { data?: { message?: string } } }).response;
      setServerError(response?.data?.message ?? "Can't reach the server. Check your connection and the API address.");
    } finally { setLoading(false); }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24 }} keyboardShouldPersistTaps="handled">
          <View style={{ gap: 20 }}>
            <View>
              <Text style={{ color: colors.primary, fontSize: 32, fontWeight: '900' }}>FinTrack</Text>
              <Text style={{ color: colors.foreground, fontSize: 22, fontWeight: '800', marginTop: 12 }}>Welcome back</Text>
              <Text style={{ color: colors.muted, marginTop: 4 }}>Sign in to manage your money.</Text>
            </View>
            {!!serverError && <ErrorBanner message={serverError} />}
            <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" error={errors.email} />
            <TextField label="Password" value={password} onChangeText={setPassword} secure error={errors.password} />
            <Link href="/(auth)/forgot-password" asChild><Pressable accessibilityRole="button" style={{ alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center' }}><Text style={{ color: colors.primary, fontWeight: '700' }}>Forgot password?</Text></Pressable></Link>
            <Button title="Sign in" onPress={() => void submit()} loading={loading} />
            <Link href="/(auth)/register" asChild><Pressable accessibilityRole="button" style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.muted }}>Create account</Text></Pressable></Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
