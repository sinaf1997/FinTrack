import { randomUUID } from 'node:crypto';
import { AI_INTERNAL_KEY, AI_SERVICE_URL, AI_TIMEOUT_MS } from '../../config/env';
import { AppError } from '../../middleware/errorHandler';
import { getFinancialSummary } from '../../services/financial-summary.service';

const RATE_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 10;
const requestTimesByUser = new Map<string, number[]>();

type UpstreamError = {
  code?: string;
  message?: string;
};

const endpointUrl = (path: string): string => new URL(path, AI_SERVICE_URL).toString();

const recordRequest = (userId: string) => {
  const now = Date.now();
  const recent = (requestTimesByUser.get(userId) ?? []).filter(
    (timestamp) => now - timestamp < RATE_WINDOW_MS,
  );
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    throw new AppError(429, 'AI request limit reached. Try again in a minute.', 'AI_RATE_LIMITED');
  }
  recent.push(now);
  requestTimesByUser.set(userId, recent);

  if (requestTimesByUser.size > 10_000) {
    for (const [id, timestamps] of requestTimesByUser) {
      if (timestamps.every((timestamp) => now - timestamp >= RATE_WINDOW_MS)) {
        requestTimesByUser.delete(id);
      }
    }
  }
};

const getErrorCode = (error: unknown): string | undefined => {
  if (typeof error !== 'object' || error === null || !('cause' in error)) return undefined;
  const cause = error.cause;
  if (typeof cause !== 'object' || cause === null || !('code' in cause)) return undefined;
  return typeof cause.code === 'string' ? cause.code : undefined;
};

const getErrorDetail = (error: unknown): string => {
  const code = getErrorCode(error);
  const message = error instanceof Error ? error.message : 'Unknown connection error';
  const cause = typeof error === 'object' && error !== null && 'cause' in error
    ? error.cause
    : undefined;
  const causeMessage = typeof cause === 'object' && cause !== null && 'message' in cause
    ? String(cause.message)
    : '';
  return `${code ? `${code}: ` : ''}${message}${causeMessage ? `; cause=${causeMessage}` : ''}`
    .replace(AI_INTERNAL_KEY, '[REDACTED]')
    .replace(/([?&]key=)[^&\s]+/gi, '$1[REDACTED]');
};

const fetchWithRetry = async (
  path: string,
  init: RequestInit,
  requestId: string,
  timeoutMs = AI_TIMEOUT_MS,
): Promise<Response> => {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await fetch(endpointUrl(path), {
        ...init,
        headers: {
          ...init.headers,
          'X-Request-ID': requestId,
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
        throw new AppError(504, 'The AI request timed out. Try again.', 'AI_TIMEOUT');
      }
      if (attempt === 0 && getErrorCode(error) === 'ECONNRESET') continue;
      console.error(JSON.stringify({
        event: 'ai_service_connection_error',
        requestId,
        error: getErrorDetail(error),
      }));
      throw new AppError(
        503,
        'The AI service is unavailable. Start the AI service and try again.',
        'AI_SERVICE_UNAVAILABLE',
      );
    }
  }
  throw new AppError(503, 'The AI service is unavailable.', 'AI_SERVICE_UNAVAILABLE');
};

const requestHeaders = (json = false): Record<string, string> => {
  if (!AI_INTERNAL_KEY) {
    throw new AppError(
      502,
      'The AI assistant is not configured correctly.',
      'AI_MISCONFIGURED',
    );
  }
  return {
    ...(json ? { 'Content-Type': 'application/json' } : {}),
    'X-Internal-Key': AI_INTERNAL_KEY,
  };
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const appErrorForUpstream = (status: number, body: unknown, requestId: string): AppError => {
  const upstreamCode = isRecord(body) && typeof body.code === 'string' ? body.code : undefined;
  console.error(JSON.stringify({
    event: 'ai_service_upstream_error',
    requestId,
    upstreamStatus: status,
    upstreamCode,
  }));

  if (status === 429 || upstreamCode === 'AI_RATE_LIMITED') {
    return new AppError(429, 'The AI assistant is rate limited. Try again shortly.', 'AI_RATE_LIMITED');
  }
  if (status === 504 || upstreamCode === 'AI_TIMEOUT') {
    return new AppError(504, 'The AI request timed out. Try again.', 'AI_TIMEOUT');
  }
  if (upstreamCode === 'AI_MISCONFIGURED' || status === 401 || status === 403 || status === 500) {
    return new AppError(
      502,
      'The AI assistant is not configured correctly.',
      'AI_MISCONFIGURED',
    );
  }
  if (status === 400 || status === 422 || upstreamCode === 'AI_BAD_REQUEST') {
    return new AppError(400, 'The AI request was invalid.', 'AI_BAD_REQUEST');
  }
  return new AppError(502, 'The AI provider could not complete the request.', 'AI_UPSTREAM_ERROR');
};

const responseText = async (response: Response, requestId: string): Promise<string> => {
  try {
    return await response.text();
  } catch (error) {
    if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      throw new AppError(504, 'The AI request timed out. Try again.', 'AI_TIMEOUT');
    }
    console.error(JSON.stringify({
      event: 'ai_service_response_read_error',
      requestId,
      error: getErrorDetail(error),
    }));
    throw new AppError(502, 'The AI service returned an unreadable response.', 'AI_UPSTREAM_ERROR');
  }
};

export const chat = async (userId: string, question: string, timeZone: string) => {
  recordRequest(userId);
  const requestId = randomUUID();
  const financialData = await getFinancialSummary(userId, timeZone);
  const response = await fetchWithRetry(
    '/internal/chat',
    {
      method: 'POST',
      headers: requestHeaders(true),
      body: JSON.stringify({ question, financial_data: financialData }),
    },
    requestId,
  );
  const text = await responseText(response, requestId);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }

  if (!response.ok) throw appErrorForUpstream(response.status, body, requestId);
  if (!isRecord(body) || typeof body.answer !== 'string' || !body.answer.trim()) {
    throw appErrorForUpstream(response.status, 'Invalid response body', requestId);
  }
  return { answer: body.answer };
};

export const health = async () => {
  const requestId = randomUUID();
  if (!AI_INTERNAL_KEY) return { fastapi: 'down' as const, gemini: 'unknown' as const };

  let fastapiResponse: Response;
  try {
    fastapiResponse = await fetchWithRetry(
      '/health',
      { method: 'GET' },
      requestId,
      Math.min(AI_TIMEOUT_MS, 5_000),
    );
  } catch {
    return { fastapi: 'down' as const, gemini: 'unknown' as const };
  }
  if (!fastapiResponse.ok) return { fastapi: 'down' as const, gemini: 'unknown' as const };

  try {
    const geminiResponse = await fetchWithRetry(
      '/health/gemini',
      { method: 'GET', headers: requestHeaders() },
      requestId,
      Math.min(AI_TIMEOUT_MS, 5_000),
    );
    if (!geminiResponse.ok) return { fastapi: 'ok' as const, gemini: 'error' as const };
    const body: unknown = await geminiResponse.json();
    return {
      fastapi: 'ok' as const,
      gemini: isRecord(body) && body.gemini === 'ok' ? 'ok' as const : 'error' as const,
    };
  } catch {
    return { fastapi: 'ok' as const, gemini: 'error' as const };
  }
};
