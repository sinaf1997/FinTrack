import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { askFinancialAssistant, askEducationAssistant, getAiErrorCode, type AiSource } from '@/api/ai';
import { SegmentedControl, ErrorBanner } from '@/components/ui/ScreenParts';
import { Screen } from '@/components/ui/Screen';
import { colors } from '@/constants/theme';

interface Message { id: number; role: 'user' | 'assistant'; content: string; sources?: AiSource[] }

export default function AssistantScreen() {
  const [mode, setMode] = useState('My finances');
  const conversations = useRef<Record<string, Message[]>>({ 'My finances': [], Learn: [] });
  const [, forceRender] = useState(0);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState('');
  const messages = conversations.current[mode];

  const send = async (questionValue = input, isRetry = false) => {
    const question = questionValue.trim();
    if (!question || sending || question.length > 500) return;
    if (!isRetry) messages.push({ id: Date.now(), role: 'user', content: question });
    setInput(''); setError(''); setRetry(''); setSending(true); forceRender((value) => value + 1);
    try {
      const response = mode === 'Learn' ? await askEducationAssistant(question) : await askFinancialAssistant(question);
      messages.push({ id: Date.now() + 1, role: 'assistant', content: response.answer, sources: response.sources });
    } catch (requestError: unknown) {
      const code = getAiErrorCode(requestError);
      const friendly: Record<string, string> = {
        AI_SERVICE_UNAVAILABLE: 'The AI assistant is busy right now. Please try again in a moment.',
        AI_TIMEOUT: 'The AI assistant is busy right now. Please try again in a moment.',
        AI_RATE_LIMITED: 'Too many questions. Please wait a minute.',
        AI_MISCONFIGURED: 'The AI assistant is not configured correctly.',
      };
      setError(friendly[code ?? ''] ?? "Can't reach the server.");
      setRetry(question);
    } finally {
      setSending(false); forceRender((value) => value + 1);
    }
  };

  const suggestions = mode === 'Learn'
    ? ['What is an emergency fund?', 'What is the difference between needs and wants?', 'How can I build a savings habit?']
    : ['How much did I spend this month?', 'Which category costs me the most?', 'Compare this month with last month'];

  return (
    <Screen scroll={false}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ padding: 16, gap: 12 }}>
          <Text style={{ color: colors.foreground, fontSize: 24, fontWeight: '900' }}>AI Assistant</Text>
          <SegmentedControl options={['My finances', 'Learn']} value={mode} onChange={setMode} />
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16 }} keyboardShouldPersistTaps="handled">
          {messages.length === 0 && <View style={{ gap: 8 }}>{suggestions.map((suggestion) => (
            <Pressable key={suggestion} onPress={() => void send(suggestion)} style={{ minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, paddingHorizontal: 12, justifyContent: 'center' }}><Text style={{ color: colors.foreground }}>{suggestion}</Text></Pressable>
          ))}</View>}
          {messages.map((message) => (
            <View key={message.id} style={{ alignSelf: message.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '85%', marginBottom: 10 }}>
              <View style={{ backgroundColor: message.role === 'user' ? colors.primary : colors.mutedBg, borderRadius: 16, borderTopRightRadius: message.role === 'user' ? 4 : 16, borderTopLeftRadius: message.role === 'assistant' ? 4 : 16, padding: 12 }}>
                <Text style={{ color: message.role === 'user' ? colors.white : colors.foreground, lineHeight: 20 }}>{message.content}</Text>
                {message.sources?.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>{message.sources.map((source, index) => (
                  <View key={`${source.title}-${index}`} style={{ backgroundColor: colors.white, borderRadius: 999, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 8, paddingVertical: 4 }}><Text style={{ color: colors.primaryDark, fontSize: 10 }}>{source.title}{source.page ? ` · p. ${source.page}` : ''}</Text></View>
                ))}</View> : null}
              </View>
            </View>
          ))}
          {sending && <Text style={{ color: colors.muted, marginBottom: 10 }}>FinTrack AI is thinking…</Text>}
          {!!error && <ErrorBanner message={error} onRetry={retry ? () => void send(retry, true) : undefined} />}
        </ScrollView>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.white }}>
          <TextInput value={input} onChangeText={setInput} maxLength={500} editable={!sending} placeholder="Ask a question..." placeholderTextColor={colors.muted} style={{ flex: 1, minHeight: 48, maxHeight: 120, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, backgroundColor: colors.background }} />
          <Pressable accessibilityLabel="Send" accessibilityRole="button" disabled={sending || !input.trim()} onPress={() => void send()} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', opacity: sending || !input.trim() ? 0.5 : 1 }}><Ionicons name="send" size={20} color={colors.white} /></Pressable>
        </View>
        <Text style={{ position: 'absolute', right: 70, bottom: 64, color: colors.muted, fontSize: 10 }}>{input.length}/500</Text>
      </KeyboardAvoidingView>
    </Screen>
  );
}
