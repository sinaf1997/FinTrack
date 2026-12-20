import axios from 'axios';
import { client } from './client';

export interface AiSource { n?: number; title: string; page: number | null; snippet?: string; filename?: string | null }
export interface AiChatResponse { answer: string; found?: boolean; route?: string; sources?: AiSource[] }

export const askFinancialAssistant = async (question: string) =>
  (await client.post<AiChatResponse>('/ai/chat', {
    question,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  }, { timeout: 45000 })).data;

export const askEducationAssistant = async (question: string) =>
  (await client.post<AiChatResponse>('/ai/education/chat', { question }, { timeout: 45000 })).data;

export function getAiErrorCode(error: unknown): string | undefined {
  if (axios.isAxiosError<{ code?: string }>(error)) return error.response?.data?.code;
  return undefined;
}
