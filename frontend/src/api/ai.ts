import axios from 'axios'
import client from './client'

export interface AiChatResponse {
  answer: string
}

export const askAiAssistant = (question: string) =>
  client
    .post<AiChatResponse>('/ai/chat', {
      question,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Addis_Ababa',
    })
    .then((response) => response.data)

export const getAiErrorCode = (error: unknown): string | undefined =>
  axios.isAxiosError<{ code?: string }>(error) ? error.response?.data?.code : undefined
