import { eq } from 'drizzle-orm';
import { db } from '../db';
import { users } from '../db/schema';
import { AppError } from '../middleware/errorHandler';
import { monthBounds, dateInTimezone } from '../utils/dates';
import { getMonthlyReport } from './reports.service';
import { listGoals } from './savings.service';
import { getRecentTransactionsInPeriod } from './transactions.service';

const money = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

const monthLabel = (month: string): string =>
  new Date(`${month}-01T00:00:00.000Z`).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

const previousMonth = (month: string): string => {
  const [year, monthNumber] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 2, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
};

const weekdayForDate = (date: string): string =>
  new Date(`${date}T00:00:00.000Z`).toLocaleDateString('en-US', {
    weekday: 'long',
    timeZone: 'UTC',
  });

const safeDescription = (description: string | null): string | null => {
  const cleaned = (description ?? '')
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const truncated = Array.from(cleaned).slice(0, 60).join('').trim();
  return truncated || null;
};

export const getFinancialSummary = async (userId: string, timeZone: string) => {
  const [user, monthly, savings] = await Promise.all([
    db
      .select({ currency: users.currency })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1)
      .then((rows) => rows[0]),
    getMonthlyReport(userId, undefined, timeZone),
    listGoals(userId),
  ]);
  if (!user) throw new AppError(404, 'User not found');

  const categoriesTruncated = monthly.categories.length > 100;
  const budgetsTruncated = monthly.budgetPerformance.items.length > 100;
  const goalsTruncated = savings.goals.length > 100;
  const periodBounds = monthBounds(monthly.month, timeZone);
  const recentTransactions = await getRecentTransactionsInPeriod(
    userId,
    periodBounds.start,
    periodBounds.end,
    timeZone,
  );
  const highestSpendingDay = monthly.daily.reduce<
    (typeof monthly.daily)[number] | null
  >((best, day) => day.expenses > (best?.expenses ?? 0) ? day : best, null);

  const summary = {
    period: monthLabel(monthly.month),
    timezone: timeZone,
    currency: user.currency,
    current_date: dateInTimezone(new Date(), timeZone),
    period_start: monthly.daily[0]?.date ?? `${monthly.month}-01`,
    period_end: monthly.daily.at(-1)?.date ?? `${monthly.month}-01`,
    daily_breakdown: monthly.daily
      .filter((day) => day.transactionCount > 0)
      .slice(0, 31)
      .map((day) => ({
        date: day.date,
        weekday: weekdayForDate(day.date),
        income: money(day.income),
        expenses: money(day.expenses),
        transaction_count: day.transactionCount,
      })),
    highest_spending_day: highestSpendingDay
      ? {
          date: highestSpendingDay.date,
          weekday: weekdayForDate(highestSpendingDay.date),
          amount: money(highestSpendingDay.expenses),
        }
      : null,
    recent_transactions: recentTransactions.map((transaction) => ({
      date: transaction.date,
      time: transaction.time,
      weekday: weekdayForDate(transaction.date),
      type: transaction.type,
      category: transaction.category,
      description: safeDescription(transaction.description),
      amount: money(transaction.amount),
    })),
    transaction_count: monthly.transactionCount,
    total_income: money(monthly.totals.income),
    total_expenses: money(monthly.totals.expenses),
    remaining_balance: money(monthly.totals.balance),
    expenses_by_category: monthly.categories.slice(0, 100).map((category) => ({
      category: category.name,
      amount: money(category.total),
    })),
    expenses_by_category_truncated: categoriesTruncated,
    monthly_comparison: {
      previous_period: monthLabel(previousMonth(monthly.month)),
      previous_income: money(monthly.previousMonth.income),
      previous_expenses: money(monthly.previousMonth.expenses),
      previous_balance: money(monthly.previousMonth.balance),
      income_change_percent: monthly.change.income,
      expenses_change_percent: monthly.change.expenses,
    },
    budget_performance: {
      total_budgeted: money(monthly.budgetPerformance.budgeted),
      spent_against_budgets: money(monthly.budgetPerformance.spent),
      remaining: money(monthly.budgetPerformance.remaining),
      categories: monthly.budgetPerformance.items.slice(0, 100).map((item) => ({
        category: item.categoryName,
        budgeted: money(item.amount),
        spent: money(item.spent),
        remaining: money(item.amount - item.spent),
        percent_used: item.percent,
      })),
      categories_truncated: budgetsTruncated,
    },
    savings_progress: {
      total_target: money(savings.totals.target),
      total_saved: money(savings.totals.saved),
      remaining: money(Math.max(savings.totals.target - savings.totals.saved, 0)),
      contributed_this_month: money(monthly.savings.contributed),
      goals: savings.goals.slice(0, 100).map((goal) => ({
        name: goal.name,
        target_amount: money(goal.targetAmount),
        saved: money(goal.saved),
        remaining: money(goal.remaining),
        percent_complete: goal.percent,
      })),
      goals_truncated: goalsTruncated,
    },
  };

  const detailLists = [
    {
      entries: summary.expenses_by_category,
      trim: () => {
        summary.expenses_by_category.pop();
        summary.expenses_by_category_truncated = true;
      },
    },
    {
      entries: summary.budget_performance.categories,
      trim: () => {
        summary.budget_performance.categories.pop();
        summary.budget_performance.categories_truncated = true;
      },
    },
    {
      entries: summary.savings_progress.goals,
      trim: () => {
        summary.savings_progress.goals.pop();
        summary.savings_progress.goals_truncated = true;
      },
    },
  ];

  while (Buffer.byteLength(JSON.stringify(summary), 'utf8') > 19 * 1024) {
    let largestEntryLength = 0;
    let trimLargestEntry: (() => void) | undefined;
    for (const list of detailLists) {
      const lastEntry = list.entries.at(-1);
      if (!lastEntry) continue;
      const entryLength = Buffer.byteLength(JSON.stringify(lastEntry), 'utf8');
      if (entryLength > largestEntryLength) {
        largestEntryLength = entryLength;
        trimLargestEntry = list.trim;
      }
    }
    if (!trimLargestEntry) break;
    trimLargestEntry();
  }

  return summary;
};
