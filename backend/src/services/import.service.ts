import crypto from 'node:crypto';
import { and, desc, eq, gte, inArray, lt, or, sql, isNull } from 'drizzle-orm';
import { db } from '../db';
import { categories, transactions } from '../db/schema';
import { AppError } from '../middleware/errorHandler';
import { dayBounds } from '../utils/dates';
import { findVisibleCategory } from './categories.service';

export interface ImportRow {
  rowIndex: number;
  occurredAt: string;
  type: 'income' | 'expense';
  amount: number;
  description?: string;
  paymentMethod?: string;
  account?: string;
  categoryId?: string;
  include?: boolean;
}

const normalizeText = (value: string | undefined) =>
  (value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

export const computeImportHash = (
  userId: string,
  row: ImportRow,
  occurrence: number,
): string => {
  const minute = new Date(row.occurredAt).toISOString().slice(0, 16) + ':00.000Z';
  const parts = [
    userId,
    row.type,
    row.amount.toFixed(2),
    minute,
    normalizeText(row.description),
    String(occurrence),
  ];
  return crypto.createHash('sha256').update(parts.join('|')).digest('hex');
};

export const computeHashesWithOccurrences = (userId: string, rows: ImportRow[]) => {
  const counts = new Map<string, number>();
  return rows.map((row) => {
    const minute = new Date(row.occurredAt).toISOString().slice(0, 16) + ':00.000Z';
    const identity = [row.type, row.amount.toFixed(2), minute, normalizeText(row.description)].join('|');
    const occurrence = (counts.get(identity) ?? 0) + 1;
    counts.set(identity, occurrence);
    return computeImportHash(userId, row, occurrence);
  });
};

export const previewImport = async (userId: string, tz: string, rows: ImportRow[]) => {
  const hashes = computeHashesWithOccurrences(userId, rows);
  const existing = hashes.length
    ? await db
        .select({ importHash: transactions.importHash })
        .from(transactions)
        .where(and(eq(transactions.userId, userId), inArray(transactions.importHash, hashes)))
    : [];
  const duplicateHashes = new Set(existing.map((row) => row.importHash).filter(Boolean));

  const result: Array<{ rowIndex: number; status: 'duplicate' | 'possible_duplicate' | 'new'; suggestedCategoryId: string | null }> = [];
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (duplicateHashes.has(hashes[index])) {
      result.push({ rowIndex: row.rowIndex, status: 'duplicate', suggestedCategoryId: null });
      continue;
    }
    const date = new Date(row.occurredAt);
    const localDate = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
    const localDateText = localDate.replace(/\//g, '-');
    const { start, end } = dayBounds(localDateText, tz);
    const [possible] = await db
      .select({ id: transactions.id })
      .from(transactions)
      .where(and(
        eq(transactions.userId, userId),
        eq(transactions.type, row.type),
        gte(transactions.occurredAt, start),
        lt(transactions.occurredAt, end),
        sql`ABS(${transactions.amount}::numeric - ${row.amount.toFixed(2)}::numeric) < 0.001`,
      ))
      .limit(1);

    let suggestedCategoryId: string | null = null;
    if (normalizeText(row.description)) {
      const [recent] = await db
        .select({ categoryId: transactions.categoryId })
        .from(transactions)
        .leftJoin(categories, eq(categories.id, transactions.categoryId))
        .where(and(
          eq(transactions.userId, userId),
          eq(transactions.type, row.type),
          sql`regexp_replace(lower(btrim(COALESCE(${transactions.description}, ''))), '\\s+', ' ', 'g') = ${normalizeText(row.description)}`,
          or(isNull(categories.userId), eq(categories.userId, userId)),
        ))
        .orderBy(desc(transactions.occurredAt), desc(transactions.createdAt))
        .limit(1);
      if (recent?.categoryId) suggestedCategoryId = recent.categoryId;
    }
    result.push({
      rowIndex: row.rowIndex,
      status: possible ? 'possible_duplicate' : 'new',
      suggestedCategoryId,
    });
  }
  return { rows: result };
};

export const commitImport = async (userId: string, tz: string, rows: ImportRow[]) => {
  void tz;
  const hashes = computeHashesWithOccurrences(userId, rows);
  let skipped = rows.filter((row) => row.include === false).length;
  let imported = 0;
  const values: Array<typeof transactions.$inferInsert> = [];

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (row.include !== true) continue;
    if (row.categoryId) {
      const category = await findVisibleCategory(userId, row.categoryId);
      if (!category || category.type !== row.type) {
        throw new AppError(400, `Row ${row.rowIndex}: category must be a visible category matching the transaction type`);
      }
    }
    values.push({
      userId,
      type: row.type,
      amount: row.amount.toFixed(2),
      categoryId: row.categoryId ?? null,
      source: row.type === 'income' ? 'CSV import' : null,
      description: row.description?.trim() || null,
      paymentMethod: row.paymentMethod?.trim() || null,
      account: row.account?.trim() || null,
      occurredAt: new Date(row.occurredAt),
      importHash: hashes[index],
    });
  }

  await db.transaction(async (tx) => {
    for (let start = 0; start < values.length; start += 500) {
      const chunk = values.slice(start, start + 500);
      const inserted = await tx
        .insert(transactions)
        .values(chunk)
        .onConflictDoNothing({
          target: [transactions.userId, transactions.importHash],
          where: sql`"transactions"."import_hash" IS NOT NULL`,
        })
        .returning({ id: transactions.id });
      imported += inserted.length;
    }
  });
  skipped += values.length - imported;
  return { imported, skipped };
};
