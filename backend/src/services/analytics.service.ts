import { sql } from 'drizzle-orm';
import { db } from '../db';

const dateInTimezone = (date: Date, timeZone: string): string => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
};

const numberValue = (value: unknown): number => Number(value ?? 0);

export const getOverview = async (
  userId: string,
  requestedMonth: string | undefined,
  timeZone: string,
) => {
  const now = new Date();
  const month = requestedMonth ?? dateInTimezone(now, timeZone).slice(0, 7);
  const monthStart = `${month}-01 00:00:00`;
  const [year, monthNumber] = month.split('-').map(Number);
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  const nextMonth = new Date(Date.UTC(year, monthNumber, 1));
  const monthEnd = `${nextMonth.toISOString().slice(0, 7)}-01 00:00:00`;
  const today = dateInTimezone(now, timeZone);

  const [totalsResult, todayResult, savingsResult, cashFlowResult, spendingResult] =
    await Promise.all([
      db.execute(sql`
        SELECT
          COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)::float8 AS income,
          COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::float8 AS expenses
        FROM transactions
        WHERE user_id = ${userId}
          AND (occurred_at AT TIME ZONE ${timeZone}) >= ${monthStart}::timestamp
          AND (occurred_at AT TIME ZONE ${timeZone}) < ${monthEnd}::timestamp
      `),
      db.execute(sql`
        SELECT COALESCE(SUM(amount), 0)::float8 AS total
        FROM transactions
        WHERE user_id = ${userId}
          AND type = 'expense'
          AND (occurred_at AT TIME ZONE ${timeZone})::date = ${today}::date
      `),
      db.execute(sql`
        SELECT
          COALESCE(SUM(contributions.amount), 0)::float8 AS total,
          COUNT(DISTINCT goals.id)::int AS "goalsCount"
        FROM savings_goals AS goals
        LEFT JOIN savings_contributions AS contributions ON contributions.goal_id = goals.id
        WHERE goals.user_id = ${userId}
      `),
      db.execute(sql`
        WITH daily AS (
          SELECT
            EXTRACT(DAY FROM (occurred_at AT TIME ZONE ${timeZone}))::int AS day,
            COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)::float8 AS income,
            COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::float8 AS expenses
          FROM transactions
          WHERE user_id = ${userId}
            AND (occurred_at AT TIME ZONE ${timeZone}) >= ${monthStart}::timestamp
            AND (occurred_at AT TIME ZONE ${timeZone}) < ${monthEnd}::timestamp
          GROUP BY 1
        )
        SELECT
          calendar.day,
          COALESCE(daily.income, 0)::float8 AS income,
          COALESCE(daily.expenses, 0)::float8 AS expenses
        FROM generate_series(1, ${daysInMonth}) AS calendar(day)
        LEFT JOIN daily ON daily.day = calendar.day
        ORDER BY calendar.day
      `),
      db.execute(sql`
        SELECT
          transactions.category_id AS "categoryId",
          COALESCE(categories.name, 'Uncategorized') AS name,
          SUM(transactions.amount)::float8 AS total
        FROM transactions
        LEFT JOIN categories ON categories.id = transactions.category_id
        WHERE transactions.user_id = ${userId}
          AND transactions.type = 'expense'
          AND (transactions.occurred_at AT TIME ZONE ${timeZone}) >= ${monthStart}::timestamp
          AND (transactions.occurred_at AT TIME ZONE ${timeZone}) < ${monthEnd}::timestamp
        GROUP BY transactions.category_id, categories.name
        ORDER BY SUM(transactions.amount) DESC
      `),
    ]);

  const totalsRow = totalsResult[0] as { income?: unknown; expenses?: unknown } | undefined;
  const income = numberValue(totalsRow?.income);
  const expenses = numberValue(totalsRow?.expenses);
  const savingsRow = savingsResult[0] as
    | { total?: unknown; goalsCount?: unknown }
    | undefined;
  const todayRow = todayResult[0] as { total?: unknown } | undefined;
  const cashFlowRows = [...cashFlowResult];
  const spendingRows = [...spendingResult];
  const expenseTotal = spendingRows.reduce(
    (sum, category) => sum + numberValue(category.total),
    0,
  );

  return {
    month,
    totals: { income, expenses, balance: income - expenses },
    todaySpending: numberValue(todayRow?.total),
    savings: {
      total: numberValue(savingsRow?.total),
      goalsCount: numberValue(savingsRow?.goalsCount),
    },
    cashFlow: cashFlowRows.map((row) => ({
      day: Number(row.day),
      income: numberValue(row.income),
      expenses: numberValue(row.expenses),
    })),
    spendingByCategory: spendingRows.map((row) => {
      const total = numberValue(row.total);
      return {
        categoryId: row.categoryId === null ? null : String(row.categoryId),
        name: String(row.name),
        total,
        percent: expenseTotal ? Math.round((total / expenseTotal) * 100) : 0,
      };
    }),
  };
};
