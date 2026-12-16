import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../db';
import { savingsContributions, savingsGoals } from '../db/schema';
import { AppError } from '../middleware/errorHandler';

const today = () => new Date().toISOString().slice(0, 10);

const assertDate = (targetDate: string | null | undefined) => {
  if (targetDate == null) return;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
    throw new AppError(400, 'Target date must be YYYY-MM-DD');
  }
  const parsed = new Date(`${targetDate}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== targetDate) {
    throw new AppError(400, 'Target date must be a valid date');
  }
  if (targetDate < today()) throw new AppError(400, 'Target date must be today or later');
};

const summaryFor = (goal: {
  id: string;
  name: string;
  targetAmount: string;
  targetDate: string | null;
  createdAt: Date;
}, saved: number) => {
  const targetAmount = Number(goal.targetAmount);
  const completed = saved >= targetAmount;
  const daysLeft = goal.targetDate === null
    ? null
    : Math.floor(
        (Date.parse(`${goal.targetDate}T00:00:00.000Z`) -
          Date.parse(`${today()}T00:00:00.000Z`)) /
          86400000,
      );
  return {
    id: goal.id,
    name: goal.name,
    targetAmount,
    targetDate: goal.targetDate,
    saved,
    remaining: Math.max(targetAmount - saved, 0),
    percent: Math.min(Math.round((saved / targetAmount) * 100), 100),
    completed,
    daysLeft,
    createdAt: goal.createdAt,
  };
};

const summariesForUser = async (userId: string) => {
  const goals = await db
    .select()
    .from(savingsGoals)
    .where(eq(savingsGoals.userId, userId));
  const totals = goals.length
    ? await db
        .select({
          goalId: savingsContributions.goalId,
          saved: sql<string>`coalesce(sum(${savingsContributions.amount}), 0)`,
        })
        .from(savingsContributions)
        .where(inArray(savingsContributions.goalId, goals.map((goal) => goal.id)))
        .groupBy(savingsContributions.goalId)
    : [];
  const savedByGoal = new Map(totals.map((entry) => [entry.goalId, Number(entry.saved)]));
  return goals
    .map((goal) => summaryFor(goal, savedByGoal.get(goal.id) ?? 0))
    .sort((left, right) => {
      if (left.completed !== right.completed) return left.completed ? 1 : -1;
      if (left.targetDate === null && right.targetDate !== null) return 1;
      if (left.targetDate !== null && right.targetDate === null) return -1;
      if (left.targetDate !== null && right.targetDate !== null) {
        const byDate = left.targetDate.localeCompare(right.targetDate);
        if (byDate !== 0) return byDate;
      }
      return new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
    });
};

const getOwnedGoal = async (userId: string, id: string) => {
  const [goal] = await db
    .select()
    .from(savingsGoals)
    .where(and(eq(savingsGoals.id, id), eq(savingsGoals.userId, userId)))
    .limit(1);
  if (!goal) throw new AppError(404, 'Savings goal not found');
  return goal;
};

export const listGoals = async (userId: string) => {
  const goals = await summariesForUser(userId);
  return {
    goals,
    totals: {
      saved: goals.reduce((sum, goal) => sum + goal.saved, 0),
      target: goals.reduce((sum, goal) => sum + goal.targetAmount, 0),
      goalsCount: goals.length,
    },
  };
};

export const createGoal = async (
  userId: string,
  input: { name: string; targetAmount: number; targetDate?: string },
) => {
  assertDate(input.targetDate);
  const [goal] = await db
    .insert(savingsGoals)
    .values({
      userId,
      name: input.name.trim(),
      targetAmount: input.targetAmount.toFixed(2),
      targetDate: input.targetDate ?? null,
    })
    .returning({ id: savingsGoals.id });
  return (await listGoals(userId)).goals.find((item) => item.id === goal.id)!;
};

export const getGoal = async (userId: string, id: string) => {
  await getOwnedGoal(userId, id);
  const goal = (await summariesForUser(userId)).find((item) => item.id === id);
  if (!goal) throw new AppError(404, 'Savings goal not found');
  const contributions = await db
    .select({
      id: savingsContributions.id,
      amount: savingsContributions.amount,
      contributedAt: savingsContributions.contributedAt,
      storageMethod: savingsContributions.storageMethod,
      bankName: savingsContributions.bankName,
      personName: savingsContributions.personName,
      storageDescription: savingsContributions.storageDescription,
      note: savingsContributions.note,
    })
    .from(savingsContributions)
    .where(eq(savingsContributions.goalId, id))
    .orderBy(desc(savingsContributions.contributedAt), desc(savingsContributions.id));
  return {
    ...goal,
    contributions: contributions.map((item) => ({
      ...item,
      amount: Number(item.amount),
    })),
  };
};

export const updateGoal = async (
  userId: string,
  id: string,
  input: { name?: string; targetAmount?: number; targetDate?: string | null },
) => {
  await getOwnedGoal(userId, id);
  if (input.targetDate !== undefined) assertDate(input.targetDate);
  const values: Partial<typeof savingsGoals.$inferInsert> = {};
  if (input.name !== undefined) values.name = input.name.trim();
  if (input.targetAmount !== undefined) values.targetAmount = input.targetAmount.toFixed(2);
  if (input.targetDate !== undefined) values.targetDate = input.targetDate;
  await db
    .update(savingsGoals)
    .set(values)
    .where(and(eq(savingsGoals.id, id), eq(savingsGoals.userId, userId)));
  return (await listGoals(userId)).goals.find((item) => item.id === id)!;
};

export const deleteGoal = async (userId: string, id: string): Promise<void> => {
  const deleted = await db
    .delete(savingsGoals)
    .where(and(eq(savingsGoals.id, id), eq(savingsGoals.userId, userId)))
    .returning({ id: savingsGoals.id });
  if (deleted.length === 0) throw new AppError(404, 'Savings goal not found');
};

export const createContribution = async (
  userId: string,
  goalId: string,
  input: {
    amount: number;
    contributedAt?: string;
    storageMethod: 'cash' | 'bank' | 'person' | 'other';
    bankName?: string;
    personName?: string;
    storageDescription?: string;
    note?: string;
  },
) => {
  await getOwnedGoal(userId, goalId);
  await db.insert(savingsContributions).values({
    goalId,
    amount: input.amount.toFixed(2),
    contributedAt: input.contributedAt ? new Date(input.contributedAt) : undefined,
    storageMethod: input.storageMethod,
    bankName: input.bankName ?? null,
    personName: input.personName?.trim() || null,
    storageDescription: input.storageDescription ?? null,
    note: input.note?.trim() || null,
  });
  return getGoal(userId, goalId);
};

export const deleteContribution = async (
  userId: string,
  goalId: string,
  contributionId: string,
): Promise<void> => {
  await getOwnedGoal(userId, goalId);
  const deleted = await db
    .delete(savingsContributions)
    .where(
      and(
        eq(savingsContributions.id, contributionId),
        eq(savingsContributions.goalId, goalId),
      ),
    )
    .returning({ id: savingsContributions.id });
  if (deleted.length === 0) throw new AppError(404, 'Savings contribution not found');
};
