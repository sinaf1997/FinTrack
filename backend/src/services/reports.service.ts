import { sql } from 'drizzle-orm';
import { db } from '../db';
import { dayBounds, dateInTimezone, monthBounds, weekBounds, currentMonthInTimezone } from '../utils/dates';
import { listBudgets } from './budgets.service';
import { savingsContributions, savingsGoals } from '../db/schema';
import { eq, gte, lt, and } from 'drizzle-orm';

const num = (value: unknown): number => Number(value ?? 0);
const roundMoney = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

const percentChange = (current: number, previous: number): number | null =>
  previous === 0 ? null : Math.round(((current - previous) / previous) * 100);

const categoriesFor = async (userId: string, start: Date, end: Date) => {
  const rows = await db.execute(sql`
    SELECT transactions.category_id AS "categoryId",
      COALESCE(categories.name, 'Uncategorized') AS name,
      SUM(transactions.amount)::float8 AS total
    FROM transactions
    LEFT JOIN categories ON categories.id = transactions.category_id
    WHERE transactions.user_id = ${userId}
      AND transactions.type = 'expense'
      AND transactions.occurred_at >= ${start.toISOString()}::timestamptz
      AND transactions.occurred_at < ${end.toISOString()}::timestamptz
    GROUP BY transactions.category_id, categories.name
    ORDER BY SUM(transactions.amount) DESC
  `);
  const total = [...rows].reduce((sum, row) => sum + num(row.total), 0);
  return [...rows].map((row) => {
    const amount = roundMoney(num(row.total));
    return {
      categoryId: row.categoryId === null ? null : String(row.categoryId),
      name: String(row.name),
      total: amount,
      percent: total ? Math.round((amount / total) * 100) : 0,
    };
  });
};

export const getDailyReport = async (userId: string, date: string | undefined, tz: string) => {
  const selected = date ?? dateInTimezone(new Date(), tz);
  const { start, end } = dayBounds(selected, tz);

  const [totalsResult, hourlyResult, hourlyTotalsResult, periodResult, categoryResult, transactionResult] = await Promise.all([
    db.execute(sql`
      SELECT
        COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)::float8 AS income,
        COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::float8 AS expenses,
        COUNT(*)::int AS "transactionCount"
      FROM transactions
      WHERE user_id = ${userId}
        AND occurred_at >= ${start.toISOString()}::timestamptz
        AND occurred_at < ${end.toISOString()}::timestamptz
    `),
    db.execute(sql`
      WITH hours AS (
        SELECT EXTRACT(HOUR FROM (occurred_at AT TIME ZONE ${tz}))::int AS hour,
          COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::float8 AS expenses
        FROM transactions
        WHERE user_id = ${userId}
          AND occurred_at >= ${start.toISOString()}::timestamptz
          AND occurred_at < ${end.toISOString()}::timestamptz
        GROUP BY 1
      )
      SELECT calendar.hour,
        COALESCE(hours.expenses, 0)::float8 AS expenses
      FROM generate_series(0, 23) AS calendar(hour)
      LEFT JOIN hours ON hours.hour = calendar.hour
      ORDER BY calendar.hour
    `),
    db.execute(sql`
      SELECT EXTRACT(HOUR FROM (occurred_at AT TIME ZONE ${tz}))::int AS hour,
        COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)::float8 AS income,
        COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::float8 AS expenses
      FROM transactions
      WHERE user_id = ${userId}
        AND occurred_at >= ${start.toISOString()}::timestamptz
        AND occurred_at < ${end.toISOString()}::timestamptz
      GROUP BY 1
      ORDER BY 1
    `),
    db.execute(sql`
      SELECT
        CASE
          WHEN EXTRACT(HOUR FROM (occurred_at AT TIME ZONE ${tz})) BETWEEN 5 AND 11 THEN 'morning'
          WHEN EXTRACT(HOUR FROM (occurred_at AT TIME ZONE ${tz})) BETWEEN 12 AND 16 THEN 'afternoon'
          WHEN EXTRACT(HOUR FROM (occurred_at AT TIME ZONE ${tz})) BETWEEN 17 AND 21 THEN 'evening'
          ELSE 'night'
        END AS key,
        COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)::float8 AS income,
        COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::float8 AS expenses
      FROM transactions
      WHERE user_id = ${userId}
        AND occurred_at >= ${start.toISOString()}::timestamptz
        AND occurred_at < ${end.toISOString()}::timestamptz
      GROUP BY key
    `),
    categoriesFor(userId, start, end),
    db.execute(sql`
      SELECT transactions.id, COALESCE(transactions.description, transactions.source, 'Transaction') AS description,
        COALESCE(categories.name, 'Uncategorized') AS "categoryName",
        transactions.amount::float8 AS amount,
        transactions.occurred_at AS "occurredAt"
      FROM transactions
      LEFT JOIN categories ON categories.id = transactions.category_id
      WHERE transactions.user_id = ${userId}
        AND transactions.type = 'expense'
        AND transactions.occurred_at >= ${start.toISOString()}::timestamptz
        AND transactions.occurred_at < ${end.toISOString()}::timestamptz
      ORDER BY transactions.amount DESC, transactions.occurred_at DESC
      LIMIT 1
    `),
  ]);

  const totalsRow = totalsResult[0] as { income?: unknown; expenses?: unknown; transactionCount?: unknown } | undefined;
  const income = roundMoney(num(totalsRow?.income));
  const expenses = roundMoney(num(totalsRow?.expenses));
  const hourly = [...hourlyResult].map((row) => ({ hour: Number(row.hour), expenses: roundMoney(num(row.expenses)) }));
  const hourlyTotalsMap = new Map(
    [...hourlyTotalsResult].map((row) => [
      Number(row.hour),
      { income: roundMoney(num(row.income)), expenses: roundMoney(num(row.expenses)) },
    ]),
  );
  const peak = hourly.reduce((best, row) => row.expenses > best.expenses ? row : best, hourly[0]);
  const categories = categoryResult;
  const topCategory = categories[0] ?? null;
  const expensive = transactionResult[0] as
    | { id: string; description: string; categoryName: string; amount: unknown; occurredAt: Date }
    | undefined;
  const periods = { morning: 0, afternoon: 0, evening: 0, night: 0 };
  hourly.forEach(({ hour, expenses: amount }) => {
    if (hour >= 5 && hour <= 11) periods.morning += amount;
    else if (hour >= 12 && hour <= 16) periods.afternoon += amount;
    else if (hour >= 17 && hour <= 21) periods.evening += amount;
    else periods.night += amount;
  });
  Object.keys(periods).forEach((key) => {
    const typed = key as keyof typeof periods;
    periods[typed] = roundMoney(periods[typed]);
  });
  const periodLabels = {
    morning: 'Morning',
    afternoon: 'Afternoon',
    evening: 'Evening',
    night: 'Night',
  } as const;
  const totalsByPeriod = new Map(
    [...periodResult].map((row) => [
      String(row.key),
      { income: roundMoney(num(row.income)), expenses: roundMoney(num(row.expenses)) },
    ]),
  );

  return {
    date: selected,
    timezone: tz,
    totals: { income, expenses, net: roundMoney(income - expenses) },
    transactionCount: Number(totalsRow?.transactionCount ?? 0),
    highestSpendingHour: peak.expenses > 0 ? { hour: peak.hour, total: peak.expenses } : null,
    highestSpendingCategory: topCategory ? { name: topCategory.name, total: topCategory.total } : null,
    mostExpensiveTransaction: expensive
      ? { id: expensive.id, description: expensive.description, categoryName: expensive.categoryName, amount: roundMoney(num(expensive.amount)), occurredAt: new Date(expensive.occurredAt).toISOString() }
      : null,
    hourly,
    incomeExpenseByHour: hourly.map((row) => ({
      hour: row.hour,
      income: hourlyTotalsMap.get(row.hour)?.income ?? 0,
      expenses: row.expenses,
    })),
    periods,
    incomeExpenseByPeriod: (['morning', 'afternoon', 'evening', 'night'] as const).map((key) => ({
      key,
      label: periodLabels[key],
      income: totalsByPeriod.get(key)?.income ?? 0,
      expenses: totalsByPeriod.get(key)?.expenses ?? 0,
    })),
    categories,
  };
};

export const getWeeklyReport = async (userId: string, date: string | undefined, tz: string) => {
  const selected = date ?? dateInTimezone(new Date(), tz);
  const week = weekBounds(selected, tz);
  const previousEnd = week.start;
  const previousWeekDate = new Date(`${week.startDate}T00:00:00.000Z`);
  previousWeekDate.setUTCDate(previousWeekDate.getUTCDate() - 7);
  const previousStartDate = previousWeekDate.toISOString().slice(0, 10);
  const previousStart = dayBounds(previousStartDate, tz).start;

  const [totalsResult, categoryResult] = await Promise.all([
    db.execute(sql`
    SELECT
      COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)::float8 AS income,
      COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::float8 AS expenses,
      COUNT(*)::int AS "transactionCount"
    FROM transactions
    WHERE user_id = ${userId}
      AND occurred_at >= ${week.start.toISOString()}::timestamptz
      AND occurred_at < ${week.end.toISOString()}::timestamptz
    `),
    categoriesFor(userId, week.start, week.end),
  ]);
  const previousResult = await db.execute(sql`
    SELECT
      COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)::float8 AS income,
      COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::float8 AS expenses
    FROM transactions
    WHERE user_id = ${userId}
      AND occurred_at >= ${previousStart.toISOString()}::timestamptz
      AND occurred_at < ${previousEnd.toISOString()}::timestamptz
  `);
  const dailyResult = await db.execute(sql`
    WITH calendar AS (
      SELECT generate_series(${week.startDate}::date, ${week.endDate}::date, '1 day')::date AS date
    ), daily AS (
      SELECT (occurred_at AT TIME ZONE ${tz})::date AS date,
        COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)::float8 AS income,
        COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::float8 AS expenses
      FROM transactions
      WHERE user_id = ${userId}
        AND occurred_at >= ${week.start.toISOString()}::timestamptz
        AND occurred_at < ${week.end.toISOString()}::timestamptz
      GROUP BY 1
    )
    SELECT to_char(calendar.date, 'YYYY-MM-DD') AS date,
      COALESCE(daily.income, 0)::float8 AS income,
      COALESCE(daily.expenses, 0)::float8 AS expenses
    FROM calendar
    LEFT JOIN daily ON daily.date = calendar.date
    ORDER BY calendar.date
  `);

  const totalsRow = totalsResult[0] as { income?: unknown; expenses?: unknown; transactionCount?: unknown } | undefined;
  const previousRow = previousResult[0] as { income?: unknown; expenses?: unknown } | undefined;
  const income = roundMoney(num(totalsRow?.income));
  const expenses = roundMoney(num(totalsRow?.expenses));
  const previousIncome = roundMoney(num(previousRow?.income));
  const previousExpenses = roundMoney(num(previousRow?.expenses));
  const daily = [...dailyResult].map((row) => ({
    date: String(row.date),
    income: roundMoney(num(row.income)),
    expenses: roundMoney(num(row.expenses)),
  })).sort((a, b) => a.date.localeCompare(b.date));
  const most = daily.reduce((best, row) => row.expenses > best.expenses ? row : best, daily[0]);

  return {
    start: week.startDate,
    end: week.endDate,
    timezone: tz,
    totals: { income, expenses, net: roundMoney(income - expenses) },
    transactionCount: Number(totalsRow?.transactionCount ?? 0),
    highestSpendingCategory: categoryResult[0]
      ? { name: categoryResult[0].name, total: categoryResult[0].total }
      : null,
    previousWeek: { income: previousIncome, expenses: previousExpenses, net: roundMoney(previousIncome - previousExpenses) },
    change: { income: percentChange(income, previousIncome), expenses: percentChange(expenses, previousExpenses) },
    daily,
    mostExpensiveDay: most.expenses > 0 ? { date: most.date, total: most.expenses } : null,
    categories: categoryResult,
  };
};

export const getMonthlyReport = async (userId: string, month: string | undefined, tz: string) => {
  const selected = month ?? currentMonthInTimezone(tz);
  const { start, end } = monthBounds(selected, tz);
  const [year, monthNumber] = selected.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();

  const previousDate = new Date(Date.UTC(year, monthNumber - 2, 1));
  const previousMonth = `${previousDate.getUTCFullYear()}-${String(previousDate.getUTCMonth() + 1).padStart(2, '0')}`;
  const previousBounds = monthBounds(previousMonth, tz);

  const [totalsResult, previousResult, dailyResult, savingsMonthResult, savingsTotalResult, categoryResult] =
    await Promise.all([
      db.execute(sql`
        SELECT COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)::float8 AS income,
          COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::float8 AS expenses
        FROM transactions
        WHERE user_id = ${userId}
          AND occurred_at >= ${start.toISOString()}::timestamptz
          AND occurred_at < ${end.toISOString()}::timestamptz
      `),
      db.execute(sql`
        SELECT COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)::float8 AS income,
          COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::float8 AS expenses
        FROM transactions
        WHERE user_id = ${userId}
          AND occurred_at >= ${previousBounds.start.toISOString()}::timestamptz
          AND occurred_at < ${previousBounds.end.toISOString()}::timestamptz
      `),
      db.execute(sql`
        WITH calendar AS (
          SELECT make_date(${year}, ${monthNumber}, series.day) AS date
          FROM generate_series(1, ${daysInMonth}) AS series(day)
        ), daily AS (
          SELECT (occurred_at AT TIME ZONE ${tz})::date AS date,
            COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)::float8 AS income,
            COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::float8 AS expenses,
            COUNT(*)::int AS count
          FROM transactions
          WHERE user_id = ${userId}
            AND occurred_at >= ${start.toISOString()}::timestamptz
            AND occurred_at < ${end.toISOString()}::timestamptz
          GROUP BY 1
        )
        SELECT to_char(calendar.date, 'YYYY-MM-DD') AS date,
          EXTRACT(DAY FROM calendar.date)::int AS day,
          COALESCE(daily.income, 0)::float8 AS income,
          COALESCE(daily.expenses, 0)::float8 AS expenses,
          COALESCE(daily.count, 0)::int AS count
        FROM calendar
        LEFT JOIN daily ON daily.date = calendar.date
        ORDER BY calendar.date
      `),
      db.execute(sql`
        SELECT COALESCE(SUM(contributions.amount), 0)::float8 AS contributed
        FROM savings_goals goals
        JOIN savings_contributions contributions ON contributions.goal_id = goals.id
        WHERE goals.user_id = ${userId}
          AND contributions.contributed_at >= ${start.toISOString()}::timestamptz
          AND contributions.contributed_at < ${end.toISOString()}::timestamptz
      `),
      db.execute(sql`
        SELECT COALESCE(SUM(contributions.amount), 0)::float8 AS "totalSaved"
        FROM savings_goals goals
        JOIN savings_contributions contributions ON contributions.goal_id = goals.id
        WHERE goals.user_id = ${userId}
      `),
      categoriesFor(userId, start, end),
    ]);

  const totalsRow = totalsResult[0] as { income?: unknown; expenses?: unknown } | undefined;
  const previousRow = previousResult[0] as { income?: unknown; expenses?: unknown } | undefined;
  const income = roundMoney(num(totalsRow?.income));
  const expenses = roundMoney(num(totalsRow?.expenses));
  const previousIncome = roundMoney(num(previousRow?.income));
  const previousExpenses = roundMoney(num(previousRow?.expenses));
  const budget = await listBudgets(userId, selected, tz);
  const savingsMonthRow = savingsMonthResult[0] as { contributed?: unknown } | undefined;
  const savingsTotalRow = savingsTotalResult[0] as { totalSaved?: unknown } | undefined;
  const history: Array<{ month: string; income: number; expenses: number }> = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const [selectedYear, selectedMonth] = selected.split('-').map(Number);
    const historyDate = new Date(Date.UTC(selectedYear, selectedMonth - 1 - offset, 1));
    const historyMonth = `${historyDate.getUTCFullYear()}-${String(historyDate.getUTCMonth() + 1).padStart(2, '0')}`;
    const bounds = monthBounds(historyMonth, tz);
    const [historyResult] = await db.execute(sql`
      SELECT
        COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)::float8 AS income,
        COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::float8 AS expenses
      FROM transactions
      WHERE user_id = ${userId}
        AND occurred_at >= ${bounds.start.toISOString()}::timestamptz
        AND occurred_at < ${bounds.end.toISOString()}::timestamptz
    `);
    const row = historyResult as { income?: unknown; expenses?: unknown } | undefined;
    history.push({
      month: historyMonth,
      income: roundMoney(num(row?.income)),
      expenses: roundMoney(num(row?.expenses)),
    });
  }
  const monthDaily = [...dailyResult].map((row) => ({
    date: String(row.date),
    day: Number(row.day),
    income: roundMoney(num(row.income)),
    expenses: roundMoney(num(row.expenses)),
    count: Number(row.count),
  }));
  const weeks = Array.from({ length: daysInMonth > 28 ? 5 : 4 }, (_, index) => {
    const firstDay = index * 7 + 1;
    const lastDay = Math.min(firstDay + 6, daysInMonth);
    const incomeTotal = monthDaily
      .filter((row) => row.day >= firstDay && row.day <= lastDay)
      .reduce((sum, row) => sum + row.income, 0);
    const expenseTotal = monthDaily
      .filter((row) => row.day >= firstDay && row.day <= lastDay)
      .reduce((sum, row) => sum + row.expenses, 0);
    const dateForDay = (day: number) =>
      `${selected}-${String(day).padStart(2, '0')}`;
    return {
      week: index + 1,
      start: dateForDay(firstDay),
      end: dateForDay(lastDay),
      income: roundMoney(incomeTotal),
      expenses: roundMoney(expenseTotal),
    };
  });

  return {
    month: selected,
    timezone: tz,
    totals: { income, expenses, balance: roundMoney(income - expenses) },
    transactionCount: monthDaily.reduce((count, row) => count + row.count, 0),
    highestSpendingCategory: categoryResult[0]
      ? { name: categoryResult[0].name, total: categoryResult[0].total }
      : null,
    previousMonth: {
      income: previousIncome,
      expenses: previousExpenses,
      balance: roundMoney(previousIncome - previousExpenses),
    },
    change: { income: percentChange(income, previousIncome), expenses: percentChange(expenses, previousExpenses) },
    budgetPerformance: {
      budgeted: roundMoney(budget.totals.budgeted),
      spent: roundMoney(budget.totals.spent),
      remaining: roundMoney(budget.totals.remaining),
      items: budget.items.map((item) => ({
        categoryName: item.categoryName,
        amount: roundMoney(item.amount),
        spent: roundMoney(item.spent),
        percent: item.percent,
        status: item.status,
      })),
    },
    savings: {
      contributed: roundMoney(num(savingsMonthRow?.contributed)),
      totalSaved: roundMoney(num(savingsTotalRow?.totalSaved)),
    },
    daily: monthDaily.map(({ date, day, income: dayIncome, expenses: dayExpenses, count }) => ({
      date,
      day,
      income: dayIncome,
      expenses: dayExpenses,
      transactionCount: count,
    })),
    weeks,
    history,
    categories: categoryResult,
  };
};
