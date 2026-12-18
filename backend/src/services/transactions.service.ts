import { and, desc, eq, gte, ilike, lt, lte, or, sql } from 'drizzle-orm';
import { db } from '../db';
import { categories, transactions } from '../db/schema';
import { AppError } from '../middleware/errorHandler';
import { findVisibleCategory } from './categories.service';

export type TransactionType = 'income' | 'expense';

export interface TransactionFields {
  type: TransactionType;
  amount: number;
  categoryId: string | null;
  source: string | null;
  description: string | null;
  paymentMethod: string | null;
  account: string | null;
  notes: string | null;
  occurredAt: string;
}

export type CreateTransactionInput = Pick<TransactionFields, 'type' | 'amount'> &
  Partial<Omit<TransactionFields, 'type' | 'amount'>>;

export type UpdateTransactionInput = Partial<TransactionFields>;

export interface ListTransactionsQuery {
  type?: TransactionType;
  categoryId?: string;
  from?: string;
  to?: string;
  search?: string;
  page: number;
  limit: number;
}

const columns = {
  id: transactions.id,
  type: transactions.type,
  amount: transactions.amount,
  categoryId: transactions.categoryId,
  categoryName: categories.name,
  source: transactions.source,
  description: transactions.description,
  paymentMethod: transactions.paymentMethod,
  account: transactions.account,
  notes: transactions.notes,
  occurredAt: transactions.occurredAt,
  createdAt: transactions.createdAt,
};

const toDto = (row: {
  id: string;
  type: TransactionType;
  amount: string;
  categoryId: string | null;
  categoryName: string | null;
  source: string | null;
  description: string | null;
  paymentMethod: string | null;
  account: string | null;
  notes: string | null;
  occurredAt: Date;
  createdAt: Date | null;
}) => ({ ...row, amount: Number(row.amount) });

export type TransactionDto = ReturnType<typeof toDto>;

const escapeLike = (value: string) => value.replace(/[\\%_]/g, (match) => `\\${match}`);

const assertCategoryMatches = async (
  userId: string,
  type: TransactionType,
  categoryId: string | null | undefined,
) => {
  if (!categoryId) return;
  const category = await findVisibleCategory(userId, categoryId);
  if (!category) throw new AppError(400, 'Category not found');
  if (category.type !== type) {
    throw new AppError(400, 'Category does not match the transaction type');
  }
};

export const getTransaction = async (userId: string, id: string): Promise<TransactionDto> => {
  const [row] = await db
    .select(columns)
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(eq(transactions.id, id), eq(transactions.userId, userId)))
    .limit(1);
  if (!row) throw new AppError(404, 'Transaction not found');
  return toDto(row);
};

export const listTransactions = async (userId: string, query: ListTransactionsQuery) => {
  const conditions = [eq(transactions.userId, userId)];
  if (query.type) conditions.push(eq(transactions.type, query.type));
  if (query.categoryId) conditions.push(eq(transactions.categoryId, query.categoryId));
  if (query.from) conditions.push(gte(transactions.occurredAt, new Date(query.from)));
  if (query.to) conditions.push(lte(transactions.occurredAt, new Date(query.to)));
  if (query.search) {
    const pattern = `%${escapeLike(query.search)}%`;
    conditions.push(
      or(
        ilike(transactions.description, pattern),
        ilike(transactions.notes, pattern),
        ilike(transactions.source, pattern),
      )!,
    );
  }
  const where = and(...conditions);

  const [rows, sums] = await Promise.all([
    db
      .select(columns)
      .from(transactions)
      .leftJoin(categories, eq(transactions.categoryId, categories.id))
      .where(where)
      .orderBy(desc(transactions.occurredAt), desc(transactions.createdAt))
      .limit(query.limit)
      .offset((query.page - 1) * query.limit),
    db
      .select({
        type: transactions.type,
        total: sql<string>`coalesce(sum(${transactions.amount}), 0)`,
        count: sql<number>`count(*)::int`,
      })
      .from(transactions)
      .where(where)
      .groupBy(transactions.type),
  ]);

  const totals = { income: 0, expense: 0 };
  let total = 0;
  for (const sum of sums) {
    totals[sum.type] = Number(sum.total);
    total += sum.count;
  }

  return { items: rows.map(toDto), page: query.page, limit: query.limit, total, totals };
};

export const getRecentTransactionsInPeriod = async (
  userId: string,
  start: Date,
  end: Date,
  timeZone: string,
) => {
  const rows = await db
    .select({
      date: sql<string>`to_char((${transactions.occurredAt} AT TIME ZONE ${timeZone})::date, 'YYYY-MM-DD')`,
      time: sql<string>`to_char(${transactions.occurredAt} AT TIME ZONE ${timeZone}, 'HH24:MI')`,
      type: transactions.type,
      category: sql<string>`COALESCE(${categories.name}, 'Uncategorized')`,
      description: transactions.description,
      amount: transactions.amount,
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(
      eq(transactions.userId, userId),
      gte(transactions.occurredAt, start),
      lt(transactions.occurredAt, end),
    ))
    .orderBy(desc(transactions.occurredAt))
    .limit(20);

  return rows.map((row) => ({ ...row, amount: Number(row.amount) }));
};

export const createTransaction = async (
  userId: string,
  input: CreateTransactionInput,
): Promise<TransactionDto> => {
  await assertCategoryMatches(userId, input.type, input.categoryId);

  const [created] = await db
    .insert(transactions)
    .values({
      userId,
      type: input.type,
      amount: input.amount.toFixed(2),
      categoryId: input.categoryId ?? null,
      source: input.source ?? null,
      description: input.description ?? null,
      paymentMethod: input.paymentMethod ?? null,
      account: input.account ?? null,
      notes: input.notes ?? null,
      occurredAt: input.occurredAt ? new Date(input.occurredAt) : undefined,
    })
    .returning({ id: transactions.id });

  return getTransaction(userId, created.id);
};

export const updateTransaction = async (
  userId: string,
  id: string,
  input: UpdateTransactionInput,
): Promise<TransactionDto> => {
  const existing = await getTransaction(userId, id);

  if (input.type !== undefined || input.categoryId !== undefined) {
    await assertCategoryMatches(
      userId,
      input.type ?? existing.type,
      input.categoryId !== undefined ? input.categoryId : existing.categoryId,
    );
  }

  const values: Partial<typeof transactions.$inferInsert> = {};
  if (input.type !== undefined) values.type = input.type;
  if (input.amount !== undefined) values.amount = input.amount.toFixed(2);
  if (input.categoryId !== undefined) values.categoryId = input.categoryId;
  if (input.source !== undefined) values.source = input.source;
  if (input.description !== undefined) values.description = input.description;
  if (input.paymentMethod !== undefined) values.paymentMethod = input.paymentMethod;
  if (input.account !== undefined) values.account = input.account;
  if (input.notes !== undefined) values.notes = input.notes;
  if (input.occurredAt !== undefined) values.occurredAt = new Date(input.occurredAt);

  await db
    .update(transactions)
    .set(values)
    .where(and(eq(transactions.id, id), eq(transactions.userId, userId)));

  return getTransaction(userId, id);
};

export const deleteTransaction = async (userId: string, id: string): Promise<void> => {
  const deleted = await db
    .delete(transactions)
    .where(and(eq(transactions.id, id), eq(transactions.userId, userId)))
    .returning({ id: transactions.id });
  if (deleted.length === 0) throw new AppError(404, 'Transaction not found');
};