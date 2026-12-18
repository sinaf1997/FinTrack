import { sql } from 'drizzle-orm';
import { db } from '../db';
import { currentMonthInTimezone, dateInTimezone, monthBounds } from '../utils/dates';

const numberValue = (value: unknown): number => Number(value ?? 0);

export const getOverview = async (
  userId: string,
  requestedMonth: string | undefined,
  timeZone: string,
) => {
  const now = new Date();
  const month = requestedMonth ?? currentMonthInTimezone(timeZone);
  const { start, end } = monthBounds(month, timeZone);
  const monthStart = start.toISOString();
  const monthEnd = end.toISOString();
  const [year, monthNumber] = month.split('-').map(Number);
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  const today = dateInTimezone(now, timeZone);

  const [totalsResult, todayResult, savingsResult, cashFlowResult, spendingResult] =
    await Promise.all([
      db.execute(sql`
        SELECT
          COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)::float8 AS income,
          COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::float8 AS expenses
        FROM transactions
        WHERE user_id = ${userId}
          AND occurred_at >= ${monthStart}::timestamptz
          AND occurred_at < ${monthEnd}::timestamptz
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
        WITH calendar AS (
          SELECT make_date(${year}, ${monthNumber}, series.day) AS date
          FROM generate_series(1, ${daysInMonth}) AS series(day)
        ), daily AS (
          SELECT
            (occurred_at AT TIME ZONE ${timeZone})::date AS date,
            COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)::float8 AS income,
            COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::float8 AS expenses
          FROM transactions
          WHERE user_id = ${userId}
            AND occurred_at >= ${monthStart}::timestamptz
            AND occurred_at < ${monthEnd}::timestamptz
          GROUP BY 1
        )
        SELECT
          to_char(calendar.date, 'YYYY-MM-DD') AS date,
          EXTRACT(DAY FROM calendar.date)::int AS day,
          COALESCE(daily.income, 0)::float8 AS income,
          COALESCE(daily.expenses, 0)::float8 AS expenses
        FROM calendar
        LEFT JOIN daily ON daily.date = calendar.date
        ORDER BY calendar.date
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
          AND transactions.occurred_at >= ${monthStart}::timestamptz
          AND transactions.occurred_at < ${monthEnd}::timestamptz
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
      date: String(row.date),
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
