import { and, eq, gte, isNull, lt, or, sql } from 'drizzle-orm';
import { db } from '../db';
import { budgets, categories, transactions } from '../db/schema';
import { AppError } from '../middleware/errorHandler';
import { findVisibleCategory } from './categories.service';
import { currentMonthInTimezone, monthBounds, parseMonth } from '../utils/dates';

const amountValue = (amount: string | number): number => Number(amount);

const assertBudgetAmount = (amount: number) => {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new AppError(400, 'Amount must be greater than 0');
  }
  if (amount > 999999999.99) throw new AppError(400, 'Amount is too large');
  if (Math.round(amount * 100) / 100 !== amount) {
    throw new AppError(400, 'Amount can have at most 2 decimal places');
  }
};

const isUniqueViolation = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  error.code === '23505';

export const listBudgets = async (userId: string, requestedMonth: string | undefined, timeZone: string) => {
  const month = requestedMonth ?? currentMonthInTimezone(timeZone);
  const monthDate = parseMonth(month);
  const { start, end } = monthBounds(month, timeZone);
  const [rows, spending] = await Promise.all([
    db
      .select({
        id: budgets.id,
        categoryId: budgets.categoryId,
        categoryName: categories.name,
        amount: budgets.amount,
      })
      .from(budgets)
      .innerJoin(categories, eq(categories.id, budgets.categoryId))
      .where(
        and(
          eq(budgets.userId, userId),
          eq(budgets.month, monthDate),
          or(isNull(categories.userId), eq(categories.userId, userId)),
        ),
      ),
    db
      .select({
        categoryId: transactions.categoryId,
        spent: sql<string>`coalesce(sum(${transactions.amount}), 0)`,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.type, 'expense'),
          gte(transactions.occurredAt, start),
          lt(transactions.occurredAt, end),
        ),
      )
      .groupBy(transactions.categoryId),
  ]);
  const spentByCategory = new Map(spending.map((item) => [item.categoryId, Number(item.spent)]));
  const items = rows
    .map((row) => {
      const amount = amountValue(row.amount);
      const spent = spentByCategory.get(row.categoryId) ?? 0;
      const remaining = amount - spent;
      const percent = amount === 0 ? 0 : Math.round((spent / amount) * 100);
      return {
        id: row.id,
        categoryId: row.categoryId,
        categoryName: row.categoryName,
        amount,
        spent,
        remaining,
        percent,
        status: percent < 80 ? 'ok' as const : percent <= 100 ? 'warning' as const : 'exceeded' as const,
      };
    })
    .sort((left, right) => right.percent - left.percent);
  const totals = items.reduce(
    (result, item) => ({
      budgeted: result.budgeted + item.amount,
      spent: result.spent + item.spent,
      remaining: result.remaining + item.remaining,
    }),
    { budgeted: 0, spent: 0, remaining: 0 },
  );
  return { month, items, totals };
};

export const createBudget = async (
  userId: string,
  input: { categoryId: string; month: string; amount: number },
) => {
  assertBudgetAmount(input.amount);
  const category = await findVisibleCategory(userId, input.categoryId);
  if (!category || category.type !== 'expense') {
    throw new AppError(400, 'Choose a visible expense category');
  }
  const month = parseMonth(input.month);
  const [existing] = await db
    .select({ id: budgets.id })
    .from(budgets)
    .where(
      and(
        eq(budgets.userId, userId),
        eq(budgets.categoryId, input.categoryId),
        eq(budgets.month, month),
      ),
    )
    .limit(1);
  if (existing) throw new AppError(409, 'A budget for this category already exists for this month');
  try {
    const [created] = await db
      .insert(budgets)
      .values({ userId, categoryId: input.categoryId, month, amount: input.amount.toFixed(2) })
      .returning({ id: budgets.id });
    return created;
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(409, 'A budget for this category already exists for this month');
    }
    throw error;
  }
};

export const updateBudget = async (userId: string, id: string, amount: number) => {
  assertBudgetAmount(amount);
  const updated = await db
    .update(budgets)
    .set({ amount: amount.toFixed(2) })
    .where(and(eq(budgets.id, id), eq(budgets.userId, userId)))
    .returning({ id: budgets.id });
  if (updated.length === 0) throw new AppError(404, 'Budget not found');
  return updated[0];
};

export const deleteBudget = async (userId: string, id: string): Promise<void> => {
  const deleted = await db
    .delete(budgets)
    .where(and(eq(budgets.id, id), eq(budgets.userId, userId)))
    .returning({ id: budgets.id });
  if (deleted.length === 0) throw new AppError(404, 'Budget not found');
};

export const copyBudgets = async (userId: string, fromMonth: string, toMonth: string) => {
  if (fromMonth === toMonth) throw new AppError(400, 'Source and target months must be different');
  const from = parseMonth(fromMonth);
  const to = parseMonth(toMonth);
  const [source, existing] = await Promise.all([
    db
      .select({ categoryId: budgets.categoryId, amount: budgets.amount })
      .from(budgets)
      .where(and(eq(budgets.userId, userId), eq(budgets.month, from))),
    db
      .select({ categoryId: budgets.categoryId })
      .from(budgets)
      .where(and(eq(budgets.userId, userId), eq(budgets.month, to))),
  ]);
  const existingCategories = new Set(existing.map((item) => item.categoryId));
  const values = source
    .filter((item) => !existingCategories.has(item.categoryId))
    .map((item) => ({ userId, categoryId: item.categoryId, month: to, amount: item.amount }));
  if (values.length === 0) return { created: 0 };
  const created = await db
    .insert(budgets)
    .values(values)
    .onConflictDoNothing({
      target: [budgets.userId, budgets.categoryId, budgets.month],
    })
    .returning({ id: budgets.id });
  return { created: created.length };
};
