import { createHash } from 'node:crypto';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { and, eq, ne } from 'drizzle-orm';
import { AI_INTERNAL_KEY, AI_SERVICE_URL, AI_TIMEOUT_MS, RAG_MAX_FILE_MB } from '../config/env';
import { client, db } from '../db';
import { documentChunks, documents } from '../db/schema';

const documentsDirectory = path.resolve(process.cwd(), '..', 'ai-service', 'documents');
const supportedExtensions = new Set(['.pdf', '.txt', '.md', '.markdown']);

const endpointUrl = (suffix: string) => new URL(suffix, AI_SERVICE_URL).toString();

const requestHeaders = () => {
  if (!AI_INTERNAL_KEY) throw new Error('AI_INTERNAL_KEY is not configured');
  return { 'X-Internal-Key': AI_INTERNAL_KEY };
};

const safeError = (body: unknown): string => {
  if (typeof body === 'object' && body !== null && 'code' in body) {
    const code = String((body as { code: unknown }).code);
    if (code === 'RAG_NO_TEXT') return 'No extractable text was found.';
    if (code === 'RAG_FILE_TOO_LARGE') return `File exceeds ${RAG_MAX_FILE_MB} MB.`;
    if (code === 'RAG_UNSUPPORTED_TYPE') return 'Unsupported file type.';
    if (code === 'RAG_INVALID_FILE') return 'The file is not a valid supported document.';
    if (code === 'RAG_PDF_TOO_MANY_PAGES') return 'PDF exceeds 300 pages.';
    if (code === 'AI_RATE_LIMITED') return 'Embedding provider is temporarily rate limited.';
    if (code === 'AI_UPSTREAM_ERROR') return 'Embedding provider could not complete the request.';
    if (code === 'AI_MISCONFIGURED') return 'AI embedding service is not configured correctly.';
  }
  return 'Document processing failed.';
};

const postJson = async (suffix: string, body: unknown) => {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const response = await fetch(endpointUrl(suffix), {
      method: 'POST',
      headers: { ...requestHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
    });
    const text = await response.text();
    let parsed: unknown = text;
    try { parsed = JSON.parse(text); } catch {}
    if (response.ok) return parsed;
    if (response.status === 429 && attempt < 5) {
      await new Promise((resolve) => setTimeout(resolve, 1000 * (2 ** attempt)));
      continue;
    }
    throw new Error(safeError(parsed));
  }
  throw new Error('Embedding service remained rate limited.');
};

const processFile = async (filePath: string, filename: string, data: Buffer, contentHash: string) => {
  const existingByHash = await db
    .select()
    .from(documents)
    .where(eq(documents.contentHash, contentHash))
    .limit(1);
  if (existingByHash[0]?.status === 'ready') {
    console.log(`SKIP ${filename} (already processed)`);
    return;
  }

  const existingByFilename = await db
    .select()
    .from(documents)
    .where(eq(documents.filename, filename))
    .limit(1);

  let documentId: string;
  if (existingByFilename[0]) {
    documentId = existingByFilename[0].id;
  } else {
    const [created] = await db
      .insert(documents)
      .values({
        title: path.basename(filename, path.extname(filename)).replace(/[-_]/g, ' '),
        filename,
        contentHash,
        status: 'processing',
        errorMessage: null,
        chunkCount: 0,
        pageCount: 0,
        sizeBytes: data.length,
      })
      .returning({ id: documents.id });
    documentId = created.id;
  }

  await db
    .update(documents)
    .set({
      contentHash,
      status: 'processing',
      errorMessage: null,
      chunkCount: 0,
      pageCount: 0,
      sizeBytes: data.length,
      title: path.basename(filename, path.extname(filename)).replace(/[-_]/g, ' '),
    })
    .where(eq(documents.id, documentId));

  try {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(data)]), filename);
    const extractionResponse = await fetch(endpointUrl('/internal/rag/extract'), {
      method: 'POST',
      headers: requestHeaders(),
      body: form,
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
    });
    const extractionText = await extractionResponse.text();
    let extraction: unknown = extractionText;
    try { extraction = JSON.parse(extractionText); } catch {}
    if (!extractionResponse.ok) throw new Error(safeError(extraction));
    if (
      typeof extraction !== 'object'
      || extraction === null
      || !Array.isArray((extraction as { chunks?: unknown }).chunks)
    ) throw new Error('Invalid extraction response.');

    const extracted = extraction as {
      pages: number | null;
      chunks: Array<{ index: number; page: number | null; content: string }>;
    };
    if (extracted.chunks.length === 0) throw new Error('No text chunks were extracted.');

    const embeddings: number[][] = [];
    for (let offset = 0; offset < extracted.chunks.length; offset += 100) {
      const batch = extracted.chunks.slice(offset, offset + 100);
      const embedBody = await postJson('/internal/embed', {
        texts: batch.map((chunk) => chunk.content),
        task: 'document',
      }) as { embeddings?: number[][]; dimensions?: number };
      if (
        !Array.isArray(embedBody.embeddings)
        || embedBody.embeddings.length !== batch.length
        || embedBody.dimensions !== 1536
        || embedBody.embeddings.some((embedding) => embedding.length !== 1536)
      ) throw new Error('Embedding service returned invalid vectors.');
      embeddings.push(...embedBody.embeddings);
    }

    await db.transaction(async (tx) => {
      await tx.delete(documentChunks).where(eq(documentChunks.documentId, documentId));
      for (let offset = 0; offset < extracted.chunks.length; offset += 50) {
        const batch = extracted.chunks.slice(offset, offset + 50);
        await tx.insert(documentChunks).values(
          batch.map((chunk, batchIndex) => ({
            documentId,
            chunkIndex: chunk.index ?? offset + batchIndex,
            page: chunk.page,
            content: chunk.content,
            embedding: embeddings[offset + batchIndex],
          })),
        );
      }
      await tx
        .update(documents)
        .set({
          status: 'ready',
          errorMessage: null,
          chunkCount: extracted.chunks.length,
          pageCount: extracted.pages ?? 0,
          contentHash,
          sizeBytes: data.length,
        })
        .where(eq(documents.id, documentId));
    });
    console.log(`READY ${filename} (${extracted.chunks.length} chunks)`);
  } catch (error) {
    const rawMessage = error instanceof Error ? error.message : 'Document processing failed.';
    const safeMessage = rawMessage.includes('insert into')
      ? 'Document database insertion failed.'
      : rawMessage.slice(0, 500);
    await db
      .update(documents)
      .set({
        status: 'failed',
        errorMessage: safeMessage,
      })
      .where(eq(documents.id, documentId));
    await db.delete(documentChunks).where(eq(documentChunks.documentId, documentId));
    const pgError = typeof error === 'object' && error !== null && 'cause' in error
      ? (error as { cause: unknown }).cause
      : error;
    const pgCode =
      typeof pgError === 'object' && pgError !== null && 'code' in pgError
        ? String((pgError as { code: unknown }).code)
        : undefined;
    const pgDetail =
      typeof pgError === 'object' && pgError !== null && 'detail' in pgError
        ? String((pgError as { detail: unknown }).detail).slice(0, 300)
        : undefined;
    console.error(`FAILED ${filename}: ${pgCode || safeMessage}${pgDetail ? ` (${pgDetail})` : ''}`);
  }
};

const main = async () => {
  if (!AI_INTERNAL_KEY) throw new Error('AI_INTERNAL_KEY is not configured');

  let entries: string[];
  try {
    entries = await readdir(documentsDirectory);
  } catch {
    throw new Error(`Document directory not found: ${documentsDirectory}`);
  }

  let processed = 0;
  for (const filename of entries.sort()) {
    const filePath = path.join(documentsDirectory, filename);
    const fileStat = await stat(filePath);
    if (!fileStat.isFile()) continue;
    const extension = path.extname(filename).toLowerCase();
    if (!supportedExtensions.has(extension)) {
      console.error(`REJECT ${filename}: unsupported file type`);
      continue;
    }
    if (fileStat.size > RAG_MAX_FILE_MB * 1024 * 1024) {
      console.error(`REJECT ${filename}: file exceeds ${RAG_MAX_FILE_MB} MB`);
      continue;
    }
    const data = await readFile(filePath);
    const contentHash = createHash('sha256').update(data).digest('hex');
    await processFile(filePath, filename, data, contentHash);
    processed += 1;
  }
  console.log(`Ingestion complete. ${processed} supported file(s) considered.`);
};

main()
  .then(async () => {
    await client.end({ timeout: 5 });
    process.exit(0);
  })
  .catch(async (error) => {
    console.error(error instanceof Error ? error.message : 'Ingestion failed.');
    await client.end({ timeout: 5 });
    process.exit(1);
  });
