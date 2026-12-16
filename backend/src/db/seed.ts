import { and, eq, isNull } from 'drizzle-orm';
import { db } from './index';
import { categories } from './schema';

const defaults = {
  expense: [
    'Food',
    'Transportation',
    'Education',
    'Accommodation',
    'Drinks',
    'Entertainment',
    'Shopping',
    'Health',
    'Internet',
    'Other',
  ],
  income: ['Allowance', 'Scholarship', 'Family Support', 'Salary', 'Freelance', 'Other'],
} as const;

const seed = async () => {
  for (const type of ['expense', 'income'] as const) {
    for (const name of defaults[type]) {
      const [existing] = await db
        .select({ id: categories.id })
        .from(categories)
        .where(and(isNull(categories.userId), eq(categories.name, name), eq(categories.type, type)))
        .limit(1);

      if (!existing) {
        await db.insert(categories).values({ name, type });
      }
    }
  }
  console.log('Default categories seeded');
};

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });