import { BrainCircuit, LoaderCircle, Send, Sparkles, UserRound } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { askAiAssistant, getAiErrorCode } from '../api/ai'
import { getErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'

type ChatMessage = {
  id: number | 'welcome'
  role: 'assistant' | 'user'
  content: string
}

const suggestedQuestions = [
  'How much did I spend this month?',
  'Which category did I spend the most on?',
  'How much money do I have remaining?',
  'How are my savings goals progressing?',
  'How can I improve my budget?',
]

export default function Assistant() {
  const { user } = useAuth()
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      content: `Hello${user?.name ? ` ${user.name.trim().split(/\s+/)[0]}` : ''}! I'm FinTrack AI. I can help you understand your spending, budgets, and savings goals using your financial summaries. What would you like to know?`,
    },
  ])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [retryQuestion, setRetryQuestion] = useState('')
  const nextMessageId = useRef(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, sending])

  const sendMessage = async (value: string, retry = false) => {
    const question = value.trim()
    if (!question || sending) return

    if (!retry) {
      setMessages((current) => [
        ...current,
        { id: ++nextMessageId.current, role: 'user', content: question },
      ])
    }
    setInput('')
    setError('')
    setRetryQuestion('')
    setSending(true)

    try {
      const response = await askAiAssistant(question)
      const answer = response.answer?.trim()
      if (!answer) throw new Error('FinTrack AI returned an empty response.')
      setMessages((current) => [
        ...current,
        { id: ++nextMessageId.current, role: 'assistant', content: answer },
      ])
    } catch (requestError) {
      const code = getAiErrorCode(requestError)
      const message = getErrorMessage(requestError)
      const retryable = [
        'AI_BUSY',
        'AI_SERVICE_UNAVAILABLE',
        'AI_TIMEOUT',
        'AI_RATE_LIMITED',
        'AI_UPSTREAM_ERROR',
      ].includes(code ?? '')
      const errorMessages: Record<string, string> = {
        AI_BUSY: 'FinTrack AI is handling many requests. Please try again shortly.',
        AI_SERVICE_UNAVAILABLE: 'FinTrack AI is unavailable right now. Check that the AI service is running.',
        AI_TIMEOUT: 'FinTrack AI took too long to respond.',
        AI_RATE_LIMITED: 'FinTrack AI is receiving too many requests. Please wait a moment.',
        AI_MISCONFIGURED: 'FinTrack AI is not configured correctly. Please contact support.',
        AI_BAD_REQUEST: 'That question could not be processed. Try rephrasing it.',
        AI_UPSTREAM_ERROR: 'FinTrack AI is temporarily unavailable. Please try again shortly.',
      }
      setError(
        errorMessages[code ?? ''] ??
          (message === 'Network Error'
            ? 'FinTrack AI is unavailable right now. Check your connection and try again.'
            : message),
      )
      if (retryable || !code) setRetryQuestion(question)
    } finally {
      setSending(false)
      inputRef.current?.focus()
    }
  }

  const submitMessage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void sendMessage(input)
  }

  return (
    <section className="space-y-5">
      <header>
        <h1 className="text-2xl font-semibold text-sidebar">AI Assistant</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Get a clearer picture of your money with FinTrack AI.
        </p>
      </header>

      <article className="flex h-[min(72vh,760px)] min-h-[480px] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex items-center gap-3 border-b border-border px-4 py-3 sm:px-6">
          <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-primary">
            <BrainCircuit size={20} />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-foreground">FinTrack AI</h2>
            <p className="text-xs text-muted-foreground">Your personal finance companion</p>
          </div>
          <span className="ml-auto inline-flex items-center gap-2 text-xs text-muted-foreground">
            <i className="size-2 rounded-full bg-emerald-500" />
            Ready to help
          </span>
        </div>

        <div
          aria-live="polite"
          aria-label="Conversation"
          className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6"
        >
          {messages.map((message) => {
            const isUser = message.role === 'user'
            return (
              <div
                key={message.id}
                className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
              >
                <span
                  className={`flex size-8 shrink-0 items-center justify-center rounded-full ${
                    isUser ? 'bg-primary text-white' : 'bg-emerald-50 text-primary'
                  }`}
                  aria-hidden="true"
                >
                  {isUser ? <UserRound size={16} /> : <BrainCircuit size={16} />}
                </span>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6 sm:max-w-[75%] ${
                    isUser
                      ? 'rounded-tr-md bg-primary text-white'
                      : 'rounded-tl-md bg-muted text-foreground'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{message.content}</p>
                </div>
              </div>
            )
          })}

          {sending && (
            <div className="flex items-start gap-3" role="status" aria-label="FinTrack AI is responding">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-primary">
                <BrainCircuit size={16} />
              </span>
              <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-md bg-muted px-4 py-3 text-sm text-muted-foreground">
                <LoaderCircle size={16} className="animate-spin" />
                FinTrack AI is thinking…
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="ml-11 flex max-w-[85%] items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:max-w-[75%]"
            >
              <span>{error}</span>
              {retryQuestion && (
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => void sendMessage(retryQuestion, true)}
                  className="shrink-0 font-semibold underline underline-offset-2 hover:text-red-900 disabled:opacity-50"
                >
                  Try again
                </button>
              )}
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {messages.length === 1 && (
          <div className="border-t border-border px-4 py-4 sm:px-6">
            <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <Sparkles size={14} className="text-primary" />
              Suggested questions
            </p>
            <div className="flex flex-wrap gap-2">
              {suggestedQuestions.map((question) => (
                <button
                  key={question}
                  type="button"
                  disabled={sending}
                  onClick={() => void sendMessage(question)}
                  className="rounded-full border border-border bg-background px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:border-primary hover:bg-emerald-50 hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {question}
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={submitMessage} className="border-t border-border p-3 sm:p-4">
          <label htmlFor="assistant-question" className="sr-only">
            Ask FinTrack AI a question
          </label>
          <div className="flex items-center gap-2 rounded-xl border border-border bg-background p-1.5 pl-4 transition-colors focus-within:border-primary">
            <input
              ref={inputRef}
              id="assistant-question"
              type="text"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask a question about your finances..."
              maxLength={500}
              disabled={sending}
              className="min-w-0 flex-1 bg-transparent py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-wait"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sending ? <LoaderCircle size={17} className="animate-spin" /> : <Send size={17} />}
            </button>
          </div>
          <p className="mt-2 text-center text-[11px] text-muted-foreground">
            FinTrack AI can make mistakes. Double-check important financial decisions.
          </p>
        </form>
      </article>
    </section>
  )
}
