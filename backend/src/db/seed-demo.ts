import { and, eq, isNull, sql } from 'drizzle-orm';
import { db } from './index';
import { budgets, categories, transactions, users } from './schema';

const TIME_ZONE = 'Africa/Addis_Ababa';
const UTC_OFFSET_HOURS = 3;
const DEMO_MARKER = '[demo]';
const args = process.argv.slice(2);
const clear = args.includes('--clear');
const emailArg = args.find((argument) => argument !== '--clear');

const exitWithError = (message: string): never => {
  console.error(message);
  process.exit(1);
};

if (process.env.NODE_ENV === 'production') {
  exitWithError('Demo data seeding is disabled in production');
}

if (!emailArg) {
  exitWithError('Email is required. Usage: npm run db:seed:demo -- user@example.com [--clear]');
}

const email = emailArg!.trim().toLowerCase();
const pad = (value: number) => String(value).padStart(2, '0');
const dateKey = (year: number, month: number, day: number) =>
  `${year}-${pad(month)}-${pad(day)}`;

const partsInTimezone = (date: Date) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
  };
};

const now = new Date();
const today = partsInTimezone(now);
const todayDate = dateKey(today.year, today.month, today.day);
const startDate = new Date(Date.UTC(today.year, today.month - 6, 1));
const startYear = startDate.getUTCFullYear();
const startMonth = startDate.getUTCMonth() + 1;
const endDate = new Date(`${todayDate}T23:59:59.999Z`);
const currentMonth = dateKey(today.year, today.month, 1);

const localInstant = (year: number, month: number, day: number, hour: number, minute: number) =>
  new Date(Date.UTC(year, month - 1, day, hour - UTC_OFFSET_HOURS, minute));

const seedRandom = (seedText: string) => {
  let seed = 2166136261;
  for (let index = 0; index < seedText.length; index += 1) {
    seed ^= seedText.charCodeAt(index);
    seed = Math.imul(seed, 16777619);
  }
  return () => {
    seed += 0x6D2B79F5;
    let value = seed;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
};

const randomInt = (random: () => number, minimum: number, maximum: number) =>
  Math.floor(random() * (maximum - minimum + 1)) + minimum;

const variedAmount = (random: () => number, base: number) => {
  const multiplier = 0.8 + random() * 0.4;
  return Math.max(5, Math.round((base * multiplier) / 5) * 5);
};

const variedMinute = (random: () => number, hour: number, minute: number) => {
  let totalMinutes = hour * 60 + minute + randomInt(random, -20, 20);
  if (totalMinutes < 0) totalMinutes = 0;
  if (totalMinutes > 1439) totalMinutes = 1439;
  return {
    hour: Math.floor(totalMinutes / 60),
    minute: totalMinutes % 60,
  };
};

const run = async () => {
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (!user) {
    exitWithError(`No user found with email ${email}`);
  }

  const deletedRows = await db
    .delete(transactions)
    .where(and(eq(transactions.userId, user.id), eq(transactions.notes, DEMO_MARKER)))
    .returning({ id: transactions.id });

  if (clear) {
    console.log(`Rows deleted: ${deletedRows.length}`);
    console.log('Rows inserted: 0 (income 0, expense 0)');
    console.log(`Date range: ${dateKey(startYear, startMonth, 1)} to ${todayDate}`);
    console.log('Total income: 0');
    console.log('Total expenses: 0');
    console.log('Budgets created: none');
    process.exit(0);
  }

  const requiredCategories = [
    ['Allowance', 'income'],
    ['Freelance', 'income'],
    ['Food', 'expense'],
    ['Drinks', 'expense'],
    ['Transportation', 'expense'],
    ['Shopping', 'expense'],
    ['Entertainment', 'expense'],
    ['Health', 'expense'],
    ['Internet', 'expense'],
  ] as const;

  const categoryRows = await db
    .select({ id: categories.id, name: categories.name, type: categories.type })
    .from(categories)
    .where(isNull(categories.userId));

  const categoryMap = new Map(
    categoryRows.map((category) => [`${category.type}:${category.name}`, category]),
  );

  for (const [name, type] of requiredCategories) {
    if (!categoryMap.has(`${type}:${name}`)) {
      exitWithError('Run npm run db:seed first');
    }
  }

  const categoryId = (name: string, type: 'income' | 'expense') =>
    categoryMap.get(`${type}:${name}`)!.id;

  const random = seedRandom(`${user.id}:${todayDate}`);
  const rows: Array<typeof transactions.$inferInsert> = [];
  let incomeCount = 0;
  let expenseCount = 0;
  let totalIncome = 0;
  let totalExpenses = 0;

  for (let monthCursor = new Date(Date.UTC(startYear, startMonth - 1, 1)); monthCursor <= endDate; monthCursor.setUTCMonth(monthCursor.getUTCMonth() + 1)) {
    const year = monthCursor.getUTCFullYear();
    const month = monthCursor.getUTCMonth() + 1;
    const allowanceInstant = localInstant(year, month, 1, 9, 0);
    if (allowanceInstant <= now) {
      rows.push({
        userId: user.id,
        type: 'income',
        amount: '5000.00',
        categoryId: categoryId('Allowance', 'income'),
        source: 'Monthly allowance',
        description: 'Monthly allowance',
        paymentMethod: 'Bank Transfer',
        notes: DEMO_MARKER,
        occurredAt: allowanceInstant,
      });
      incomeCount += 1;
      totalIncome += 5000;
    }
  }

  for (let monthCursor = new Date(Date.UTC(startYear, startMonth - 1, 1)); monthCursor <= endDate; monthCursor.setUTCMonth(monthCursor.getUTCMonth() + 2)) {
    const year = monthCursor.getUTCFullYear();
    const month = monthCursor.getUTCMonth() + 1;
    const freelanceTime = variedMinute(random, 15, 0);
    const freelanceInstant = localInstant(year, month, 15, freelanceTime.hour, freelanceTime.minute);
    if (freelanceInstant <= now) {
      const amount = randomInt(random, 800, 2500);
      rows.push({
        userId: user.id,
        type: 'income',
        categoryId: categoryId('Freelance', 'income'),
        amount: amount.toFixed(2),
        source: 'Freelance project',
        description: 'Freelance project',
        paymentMethod: 'Mobile Money',
        notes: DEMO_MARKER,
        occurredAt: freelanceInstant,
      });
      incomeCount += 1;
      totalIncome += amount;
    }
  }

  for (let cursor = new Date(Date.UTC(startYear, startMonth - 1, 1)); cursor <= endDate; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    const year = cursor.getUTCFullYear();
    const month = cursor.getUTCMonth() + 1;
    const day = cursor.getUTCDate();
    if (random() < 0.12) continue;

    const expenseItems = [
      { description: 'Breakfast', category: 'Food', base: 80, hour: 7, minute: 30, probability: 0.70 },
      { description: 'Coffee', category: 'Drinks', base: 40, hour: 9, minute: 0, probability: 0.60 },
      { description: 'Lunch', category: 'Food', base: 150, hour: 12, minute: 30, probability: 0.90 },
      { description: 'Taxi', category: 'Transportation', base: 100, hour: 14, minute: 0, probability: 0.50 },
      { description: 'Snack', category: 'Food', base: 50, hour: 16, minute: 0, probability: 0.50 },
      { description: 'Dinner', category: 'Food', base: 120, hour: 19, minute: 0, probability: 0.80 },
    ] as const;

    for (const item of expenseItems) {
      if (random() < item.probability) {
        const time = variedMinute(random, item.hour, item.minute);
        const occurredAt = localInstant(year, month, day, time.hour, time.minute);
        if (occurredAt <= now) {
          const amount = variedAmount(random, item.base);
          rows.push({
            userId: user.id,
            type: 'expense',
            amount: amount.toFixed(2),
            categoryId: categoryId(item.category, 'expense'),
            description: item.description,
            paymentMethod: random() < 0.8 ? 'Cash' : 'Mobile Money',
            source: 'Demo',
            notes: DEMO_MARKER,
            occurredAt,
          });
          expenseCount += 1;
          totalExpenses += amount;
        }
      }
    }

    const extras: Array<{ probability: number; description: string; category: 'Shopping' | 'Entertainment' | 'Health'; minimum: number; maximum: number; hour: number; minute: number }> = [
      { probability: 0.03, description: 'Shopping', category: 'Shopping', minimum: 300, maximum: 1500, hour: 17, minute: 30 },
      { probability: 0.08, description: 'Entertainment', category: 'Entertainment', minimum: 100, maximum: 400, hour: 20, minute: 30 },
      { probability: 0.01, description: 'Health expense', category: 'Health', minimum: 100, maximum: 600, hour: 10, minute: 0 },
    ];
    for (const extra of extras) {
      if (random() < extra.probability) {
        const time = variedMinute(random, extra.hour, extra.minute);
        const occurredAt = localInstant(year, month, day, time.hour, time.minute);
        if (occurredAt <= now) {
          const amount = randomInt(random, extra.minimum, extra.maximum);
          rows.push({
            userId: user.id,
            type: 'expense',
            amount: amount.toFixed(2),
            categoryId: categoryId(extra.category, 'expense'),
            description: extra.description,
            paymentMethod: random() < 0.8 ? 'Cash' : 'Mobile Money',
            source: 'Demo',
            notes: DEMO_MARKER,
            occurredAt,
          });
          expenseCount += 1;
          totalExpenses += amount;
        }
      }
    }

    if (day === 5) {
      const time = variedMinute(random, 10, 0);
      const occurredAt = localInstant(year, month, day, time.hour, time.minute);
      if (occurredAt <= now) {
        const amount = randomInt(random, 200, 500);
        rows.push({
          userId: user.id,
          type: 'expense',
          amount: amount.toFixed(2),
          categoryId: categoryId('Internet', 'expense'),
          description: 'Data package',
          paymentMethod: random() < 0.8 ? 'Cash' : 'Mobile Money',
          source: 'Demo',
          notes: DEMO_MARKER,
          occurredAt,
        });
        expenseCount += 1;
        totalExpenses += amount;
      }
    }
  }

  for (let index = 0; index < rows.length; index += 500) {
    await db.insert(transactions).values(rows.slice(index, index + 500));
  }

  const demoSpending = await db.execute(sql`
    SELECT transactions.category_id AS "categoryId",
      categories.name AS "categoryName",
      SUM(transactions.amount)::float8 AS spent
    FROM transactions
    LEFT JOIN categories ON categories.id = transactions.category_id
    WHERE transactions.user_id = ${user.id}
      AND transactions.type = 'expense'
      AND transactions.notes = ${DEMO_MARKER}
    GROUP BY transactions.category_id, categories.name
    ORDER BY SUM(transactions.amount) DESC
    LIMIT 3
  `);

  const createdBudgets: string[] = [];
  const [existingBudget] = await db
    .select({ id: budgets.id })
    .from(budgets)
    .where(and(eq(budgets.userId, user.id), eq(budgets.month, currentMonth)))
    .limit(1);

  if (!existingBudget) {
    for (const row of demoSpending) {
      if (!row.categoryId) continue;
      const spent = Number(row.spent ?? 0);
      const averageMonthly = spent / 6;
      const amount = Math.ceil((averageMonthly * 1.1) / 100) * 100;
      await db
        .insert(budgets)
        .values({
          userId: user.id,
          categoryId: String(row.categoryId),
          month: currentMonth,
          amount: amount.toFixed(2),
        })
        .onConflictDoNothing();
      createdBudgets.push(`${row.categoryName}: ${amount.toFixed(2)} ETB`);
    }
  }

  console.log(`Rows deleted: ${deletedRows.length}`);
  console.log(`Rows inserted: ${rows.length} (income ${incomeCount}, expense ${expenseCount})`);
  console.log(`Date range: ${dateKey(startYear, startMonth, 1)} to ${todayDate}`);
  console.log(`Total income: ${totalIncome.toFixed(2)} ETB`);
  console.log(`Total expenses: ${totalExpenses.toFixed(2)} ETB`);
  console.log(
    createdBudgets.length > 0
      ? `Budgets created: ${createdBudgets.join(', ')}`
      : 'Budgets created: none',
  );
  process.exit(0);
};

run().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
