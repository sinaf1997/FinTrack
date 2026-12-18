import { eq } from 'drizzle-orm';
import { db } from '../db';
import { users } from '../db/schema';
import { AppError } from '../middleware/errorHandler';
import { getMonthlyReport } from './reports.service';
import { listGoals } from './savings.service';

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

  return {
    period: monthLabel(monthly.month),
    timezone: timeZone,
    currency: user.currency,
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
};
