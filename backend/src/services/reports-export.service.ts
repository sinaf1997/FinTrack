import { eq, sql } from 'drizzle-orm';
import { db } from '../db';
import { categories, transactions, users } from '../db/schema';
import { dayBounds, monthBounds, weekBounds } from '../utils/dates';
import {
  getDailyReport,
  getMonthlyReport,
  getWeeklyReport,
} from './reports.service';

interface ExportQuery {
  period: 'daily' | 'weekly' | 'monthly';
  date?: string;
  month?: string;
  tz: string;
}

const amount = (value: number | null | undefined) =>
  value === null || value === undefined ? '' : value.toFixed(2);

const safeText = (value: unknown) => {
  const text = value == null ? '' : String(value);
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
};

const csvCell = (value: string | number) => {
  const text = String(value);
  return /[,"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const csv = (rows: Array<Array<string | number>>) =>
  `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`;

const generatedAt = (date: Date, tz: string) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);

export const exportReport = async (userId: string, query: ExportQuery) => {
  const [user] = await db
    .select({ currency: users.currency })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user) throw new Error('Authenticated user not found');

  let report:
    | Awaited<ReturnType<typeof getDailyReport>>
    | Awaited<ReturnType<typeof getWeeklyReport>>
    | Awaited<ReturnType<typeof getMonthlyReport>>;
  let from: string;
  let to: string;
  let periodKey: string;
  let periodLabel: string;
  let start: Date;
  let end: Date;

  if (query.period === 'daily') {
    const date = query.date!;
    const bounds = dayBounds(date, query.tz);
    start = bounds.start;
    end = bounds.end;
    from = date;
    to = date;
    periodKey = date;
    periodLabel = date;
    report = await getDailyReport(userId, date, query.tz);
  } else if (query.period === 'weekly') {
    const result = await getWeeklyReport(userId, query.date!, query.tz);
    report = result;
    from = result.start;
    to = result.end;
    periodKey = `${result.start}-${result.end}`;
    periodLabel = `${result.start} – ${result.end}`;
    const bounds = weekBounds(query.date!, query.tz);
    start = bounds.start;
    end = bounds.end;
  } else {
    const month = query.month!;
    const result = await getMonthlyReport(userId, month, query.tz);
    report = result;
    from = `${month}-01`;
    const [year, monthNumber] = month.split('-').map(Number);
    const finalDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
    to = `${month}-${String(finalDay).padStart(2, '0')}`;
    periodKey = month;
    periodLabel = month;
    const bounds = monthBounds(month, query.tz);
    start = bounds.start;
    end = bounds.end;
  }

  const transactionRows = await db.execute(sql`
    SELECT
      to_char(transactions.occurred_at AT TIME ZONE ${query.tz}, 'YYYY-MM-DD') AS date,
      to_char(transactions.occurred_at AT TIME ZONE ${query.tz}, 'HH24:MI') AS time,
      transactions.type,
      COALESCE(categories.name, 'Uncategorized') AS "categoryName",
      transactions.description,
      transactions.payment_method AS "paymentMethod",
      transactions.account,
      transactions.amount::float8 AS amount,
      transactions.notes
    FROM transactions
    LEFT JOIN categories ON categories.id = transactions.category_id
    WHERE transactions.user_id = ${userId}
      AND transactions.occurred_at >= ${start.toISOString()}::timestamptz
      AND transactions.occurred_at < ${end.toISOString()}::timestamptz
    ORDER BY transactions.occurred_at ASC
    LIMIT 20000
  `);

  const rows: Array<Array<string | number>> = [
    ['Report'],
    ['Type', 'Period', 'From', 'To', 'Generated at', 'Timezone', 'Currency'],
    [
      query.period,
      periodLabel,
      from,
      to,
      generatedAt(new Date(), query.tz),
      query.tz,
      user.currency,
    ],
    [],
    ['Summary'],
    ['Metric', 'Detail', 'Amount'],
  ];

  const addSummary = (label: string, detail: string, value: string | number) =>
    rows.push([label, detail, value]);

  if (query.period === 'daily') {
    const daily = report as Awaited<ReturnType<typeof getDailyReport>>;
    addSummary('Income', '', amount(daily.totals.income));
    addSummary('Expenses', '', amount(daily.totals.expenses));
    addSummary('Net', '', amount(daily.totals.net));
    addSummary('Transactions', '', daily.transactionCount);
    addSummary(
      'Highest spending category',
      safeText(daily.highestSpendingCategory?.name),
      amount(daily.highestSpendingCategory?.total),
    );
    addSummary(
      'Highest spending hour',
      daily.highestSpendingHour ? `${String(daily.highestSpendingHour.hour).padStart(2, '0')}:00` : '',
      amount(daily.highestSpendingHour?.total),
    );
    addSummary(
      'Most expensive transaction',
      safeText(daily.mostExpensiveTransaction?.description),
      amount(daily.mostExpensiveTransaction?.amount),
    );
  } else if (query.period === 'weekly') {
    const weekly = report as Awaited<ReturnType<typeof getWeeklyReport>>;
    addSummary('Income', '', amount(weekly.totals.income));
    addSummary('Expenses', '', amount(weekly.totals.expenses));
    addSummary('Net', '', amount(weekly.totals.net));
    addSummary('Transactions', '', weekly.transactionCount);
    addSummary(
      'Highest spending category',
      safeText(weekly.highestSpendingCategory?.name),
      amount(weekly.highestSpendingCategory?.total),
    );
    addSummary(
      'Most expensive day',
      weekly.mostExpensiveDay?.date ?? '',
      amount(weekly.mostExpensiveDay?.total),
    );
    addSummary('Previous-week income', '', amount(weekly.previousWeek.income));
    addSummary('Previous-week expenses', '', amount(weekly.previousWeek.expenses));
    addSummary('Previous-week net', '', amount(weekly.previousWeek.net));
    addSummary('Income change (%)', '', weekly.change.income ?? '');
    addSummary('Expenses change (%)', '', weekly.change.expenses ?? '');
  } else {
    const monthly = report as Awaited<ReturnType<typeof getMonthlyReport>>;
    addSummary('Income', '', amount(monthly.totals.income));
    addSummary('Expenses', '', amount(monthly.totals.expenses));
    addSummary('Net', '', amount(monthly.totals.balance));
    addSummary('Transactions', '', monthly.transactionCount);
    addSummary(
      'Highest spending category',
      safeText(monthly.highestSpendingCategory?.name),
      amount(monthly.highestSpendingCategory?.total),
    );
    addSummary('Previous-month income', '', amount(monthly.previousMonth.income));
    addSummary('Previous-month expenses', '', amount(monthly.previousMonth.expenses));
    addSummary('Previous-month net', '', amount(monthly.previousMonth.balance));
    addSummary('Income change (%)', '', monthly.change.income ?? '');
    addSummary('Expenses change (%)', '', monthly.change.expenses ?? '');
    addSummary('Budgeted', '', amount(monthly.budgetPerformance.budgeted));
    addSummary('Budget spent', '', amount(monthly.budgetPerformance.spent));
    addSummary('Budget remaining', '', amount(monthly.budgetPerformance.remaining));
  }

  rows.push([], ['Breakdown']);
  if (query.period === 'daily') {
    const daily = report as Awaited<ReturnType<typeof getDailyReport>>;
    rows.push(['Hour', 'Income', 'Expenses']);
    for (const hour of daily.incomeExpenseByHour) {
      rows.push([`${String(hour.hour).padStart(2, '0')}:00`, amount(hour.income), amount(hour.expenses)]);
    }
  } else if (query.period === 'weekly') {
    const weekly = report as Awaited<ReturnType<typeof getWeeklyReport>>;
    rows.push(['Date', 'Day', 'Income', 'Expenses']);
    for (const day of weekly.daily) {
      const weekday = new Date(`${day.date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
      rows.push([day.date, weekday, amount(day.income), amount(day.expenses)]);
    }
  } else {
    const monthly = report as Awaited<ReturnType<typeof getMonthlyReport>>;
    rows.push(['Week', 'From', 'To', 'Income', 'Expenses']);
    for (const week of monthly.weeks) {
      rows.push([week.week, week.start, week.end, amount(week.income), amount(week.expenses)]);
    }
  }

  const categoriesForReport = report.categories;
  rows.push([], ['Category comparison'], ['Category', 'Amount', 'Percent']);
  for (const category of categoriesForReport) {
    rows.push([safeText(category.name), amount(category.total), category.percent]);
  }

  if (query.period === 'monthly') {
    const monthly = report as Awaited<ReturnType<typeof getMonthlyReport>>;
    rows.push([], ['Budget performance'], ['Category', 'Budget', 'Spent', 'Remaining', 'Percent', 'Status']);
    for (const budget of monthly.budgetPerformance.items) {
      rows.push([
        safeText(budget.categoryName),
        amount(budget.amount),
        amount(budget.spent),
        amount(budget.amount - budget.spent),
        budget.percent,
        budget.status,
      ]);
    }
  }

  rows.push([], ['Transactions'], [
    'Date',
    'Time',
    'Type',
    'Category',
    'Description',
    'Payment method',
    'Account',
    'Amount',
    'Notes',
  ]);
  for (const row of transactionRows) {
    const transaction = row as {
      date: string;
      time: string;
      type: string;
      categoryName: string;
      description: string | null;
      paymentMethod: string | null;
      account: string | null;
      amount: number;
      notes: string | null;
    };
    rows.push([
      transaction.date,
      transaction.time,
      transaction.type,
      safeText(transaction.categoryName),
      safeText(transaction.description),
      safeText(transaction.paymentMethod),
      safeText(transaction.account),
      amount(Number(transaction.amount)),
      safeText(transaction.notes),
    ]);
  }

  return {
    filename: `fintrack-report-${query.period}-${periodKey}.csv`,
    content: csv(rows),
  };
};
