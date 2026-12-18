import { randomUUID } from 'node:crypto';
import { AI_INTERNAL_KEY, AI_SERVICE_URL, AI_TIMEOUT_MS } from '../../config/env';
import { AppError } from '../../middleware/errorHandler';
import { getFinancialSummary } from '../../services/financial-summary.service';
import { eq, sql } from 'drizzle-orm';
import { db } from '../../db';
import { documents } from '../../db/schema';
import { RAG_MIN_SIMILARITY, RAG_TOP_K } from '../../config/env';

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
  if (status === 503) {
    return new AppError(503, 'The AI provider is temporarily unavailable. Please try again shortly.', upstreamCode);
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

const embedQuestion = async (question: string, requestId: string): Promise<unknown> => {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const response = await fetchWithRetry(
      '/internal/embed',
      {
        method: 'POST',
        headers: requestHeaders(true),
        body: JSON.stringify({ texts: [question], task: 'query' }),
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
    if (response.ok) return body;
    if (response.status === 429 && attempt < 5) {
      await new Promise((resolve) => setTimeout(resolve, 1000 * (2 ** attempt)));
      continue;
    }
    throw appErrorForUpstream(response.status, body, requestId);
  }
  throw new AppError(429, 'The AI assistant is rate limited. Try again shortly.', 'AI_RATE_LIMITED');
};

type AssistantRoute = 'education' | 'financial_data' | 'combined';

const classifyQuestion = (question: string): AssistantRoute => {
  const normalized = question.toLowerCase();
  const educationPattern =
    /\b(personal finance|personal budgeting|budget(?:ing)?|emergency fund|saving(?:s)? habit|save (?:money|habit)|needs (?:and|vs\.?|versus) wants|unnecessary expenses|track(?:ing)? (?:my |our )?expenses?|reduce (?:my |our )?(?:spending|expenses)|improve (?:my |our )?budget|financial education|debt|credit score|invest(?:ing|ment)?|inflation|interest|retirement|insurance|tax(?:es)?|income tax)\b/i;
  const dataPattern =
    /\b(my|our|the)\b.*\b(income|balance|savings?|budget|expenses?|spending|transactions?|categories?|savings goals?|remaining|money)\b|\bhow much\b.*\b(spend|spent|spending|saved|savings?|income|balance|remaining|money)\b|\bwhat (?:is|are)\b.*\b(my|our)\b|\bwhich category\b.*\b(spent|spending)\b|\bam i\b.*\b(over|exceed|budget)\b|\b(spend|spent|spending|saved|income|expenses)\b.*\b(today|this (?:day|week|month|year)|last (?:week|month|year)|yesterday)\b|\b(last|highest|lowest|most|recent)\b.*\b(transaction|spending|expense|category)\b|\b(savings?) goals?\b.*\b(progress|progressing)\b/i;

  const isEducation = educationPattern.test(normalized);
  const isData = dataPattern.test(normalized);
  if (isEducation && isData) return 'combined';
  if (isEducation) return 'education';
  if (isData) return 'financial_data';
  return 'financial_data';
};

export const chat = async (userId: string, question: string, timeZone: string) => {
  const requestId = randomUUID();
  const kind = classifyQuestion(question);

  if (kind === 'education') {
    const result = await educationChat(userId, question);
    return { ...result, route: 'education' };
  }

  if (kind === 'combined') {
    return await combinedChat(userId, question, timeZone);
  }

  recordRequest(userId);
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
  return { found: true, route: 'financial_data', answer: body.answer, sources: [] as EducationSource[] };
};

type EducationSource = {
  title: string;
  filename: string | null;
  page: number | null;
};

export const educationChat = async (userId: string, question: string) => {
  recordRequest(userId);
  const requestId = randomUUID();

  const [readyDocument] = await db
    .select({ id: documents.id })
    .from(documents)
    .where(eq(documents.status, 'ready'))
    .limit(1);

  if (!readyDocument) {
    return {
      found: false,
      answer: 'The financial education knowledge base is currently empty.',
      sources: [] as EducationSource[],
    };
  }

  const embedBody = await embedQuestion(question, requestId);
  if (
    !isRecord(embedBody)
    || !Array.isArray(embedBody.embeddings)
    || !Array.isArray(embedBody.embeddings[0])
    || embedBody.embeddings[0].length !== 1536
  ) {
    throw new AppError(502, 'The AI service returned invalid embeddings.', 'AI_UPSTREAM_ERROR');
  }
  const queryEmbedding = embedBody.embeddings[0] as number[];
  const vectorLiteral = `[${queryEmbedding.join(',')}]`;

  const rows = await db.execute(sql`
    SELECT dc.content,
           dc.page,
           d.title,
           d.filename,
           1 - (dc.embedding <=> ${vectorLiteral}::vector(1536)) AS similarity
    FROM document_chunks dc
    JOIN documents d ON d.id = dc.document_id
    WHERE d.status = 'ready'
      AND dc.embedding IS NOT NULL
    ORDER BY dc.embedding <=> ${vectorLiteral}::vector(1536)
    LIMIT ${RAG_TOP_K}
  `);

  const relevant = rows.filter((row) => {
    const similarity = Number(row.similarity);
    return Number.isFinite(similarity) && similarity >= RAG_MIN_SIMILARITY;
  }) as Array<{
    content: string;
    page: number | null;
    title: string;
    filename: string | null;
    similarity: number | string;
  }>;

  if (relevant.length === 0) {
    return {
      found: false,
      answer: "I couldn't find that in the approved financial education documents.",
      sources: [] as EducationSource[],
    };
  }

  const excerpts = relevant.map((row, index) => ({
    source: index + 1,
    title: row.title,
    page: row.page,
    content: row.content,
  }));
  const answerResponse = await fetchWithRetry(
    '/internal/rag/answer',
    {
      method: 'POST',
      headers: requestHeaders(true),
      body: JSON.stringify({ question, excerpts }),
    },
    requestId,
  );
  const answerText = await responseText(answerResponse, requestId);
  let answerBody: unknown;
  try {
    answerBody = JSON.parse(answerText);
  } catch {
    answerBody = answerText;
  }
  if (!answerResponse.ok) throw appErrorForUpstream(answerResponse.status, answerBody, requestId);
  if (!isRecord(answerBody) || typeof answerBody.answer !== 'string' || !answerBody.answer.trim()) {
    throw appErrorForUpstream(answerResponse.status, 'Invalid response body', requestId);
  }

  const sources = relevant.map((row) => ({
    title: row.title,
    filename: row.filename,
    page: row.page,
  }));
  return { found: true, answer: answerBody.answer, sources };
};

export const combinedChat = async (userId: string, question: string, timeZone: string) => {
  recordRequest(userId);
  const requestId = randomUUID();
  const financialData = await getFinancialSummary(userId, timeZone);

  const embedBody = await embedQuestion(question, requestId);
  if (
    !isRecord(embedBody)
    || !Array.isArray(embedBody.embeddings)
    || !Array.isArray(embedBody.embeddings[0])
    || embedBody.embeddings[0].length !== 1536
  ) {
    throw new AppError(502, 'The AI service returned invalid embeddings.', 'AI_UPSTREAM_ERROR');
  }
  const queryEmbedding = embedBody.embeddings[0] as number[];
  const vectorLiteral = `[${queryEmbedding.join(',')}]`;
  const rows = await db.execute(sql`
    SELECT dc.content,
           dc.page,
           d.title,
           d.filename,
           1 - (dc.embedding <=> ${vectorLiteral}::vector(1536)) AS similarity
    FROM document_chunks dc
    JOIN documents d ON d.id = dc.document_id
    WHERE d.status = 'ready'
      AND dc.embedding IS NOT NULL
    ORDER BY dc.embedding <=> ${vectorLiteral}::vector(1536)
    LIMIT ${RAG_TOP_K}
  `);
  const relevant = rows.filter((row) => {
    const similarity = Number(row.similarity);
    return Number.isFinite(similarity) && similarity >= RAG_MIN_SIMILARITY;
  }) as Array<{
    content: string;
    page: number | null;
    title: string;
    filename: string | null;
  }>;

  if (relevant.length === 0) {
    return {
      found: true,
      route: 'combined',
      answer: 'I found your FinTrack financial summary, but could not find sufficiently relevant guidance in the approved financial education documents.',
      sources: [] as EducationSource[],
    };
  }

  const excerpts = relevant.map((row, index) => ({
    source: index + 1,
    title: row.title,
    page: row.page,
    content: row.content,
  }));
  const answerResponse = await fetchWithRetry(
    '/internal/rag/answer',
    {
      method: 'POST',
      headers: requestHeaders(true),
      body: JSON.stringify({ question, excerpts, financial_data: financialData }),
    },
    requestId,
  );
  const answerText = await responseText(answerResponse, requestId);
  let answerBody: unknown;
  try {
    answerBody = JSON.parse(answerText);
  } catch {
    answerBody = answerText;
  }
  if (!answerResponse.ok) throw appErrorForUpstream(answerResponse.status, answerBody, requestId);
  if (!isRecord(answerBody) || typeof answerBody.answer !== 'string') {
    throw appErrorForUpstream(answerResponse.status, 'Invalid response body', requestId);
  }
  return {
    found: true,
    route: 'combined',
    answer: answerBody.answer,
    sources: relevant.map((row) => ({
      title: row.title,
      filename: row.filename,
      page: row.page,
    })),
  };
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
