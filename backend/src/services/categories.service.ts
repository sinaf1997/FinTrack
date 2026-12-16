import { and, eq, isNull, ne, or, sql } from 'drizzle-orm';
import { db } from '../db';
import { categories } from '../db/schema';
import { AppError } from '../middleware/errorHandler';

export type CategoryType = 'income' | 'expense';

export interface CategoryDto {
  id: string;
  name: string;
  type: CategoryType;
  isDefault: boolean;
}

type CategoryRow = typeof categories.$inferSelect;

const toDto = (row: CategoryRow): CategoryDto => ({
  id: row.id,
  name: row.name,
  type: row.type ?? 'expense',
  isDefault: row.userId === null,
});

const visibleTo = (userId: string) => or(isNull(categories.userId), eq(categories.userId, userId));

// Default category or one owned by the user. Used by the transactions service too.
export const findVisibleCategory = async (userId: string, id: string) => {
  const [row] = await db
    .select()
    .from(categories)
    .where(and(eq(categories.id, id), visibleTo(userId)))
    .limit(1);
  return row;
};

const getOwnCategory = async (userId: string, id: string): Promise<CategoryRow> => {
  const [row] = await db
    .select()
    .from(categories)
    .where(and(eq(categories.id, id), visibleTo(userId)))
    .limit(1);
  if (!row) throw new AppError(404, 'Category not found');
  if (row.userId === null) {
    throw new AppError(403, 'Default categories cannot be changed');
  }
  return row;
};

const assertNameAvailable = async (
  userId: string,
  name: string,
  type: CategoryType,
  excludeId?: string,
) => {
  const [duplicate] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(
      and(
        visibleTo(userId),
        eq(categories.type, type),
        sql`lower(${categories.name}) = ${name.toLowerCase()}`,
        excludeId ? ne(categories.id, excludeId) : undefined,
      ),
    )
    .limit(1);
  if (duplicate) throw new AppError(409, 'A category with this name already exists');
};

export const listCategories = async (
  userId: string,
  type?: CategoryType,
): Promise<CategoryDto[]> => {
  const rows = await db
    .select()
    .from(categories)
    .where(and(visibleTo(userId), type ? eq(categories.type, type) : undefined))
    .orderBy(sql`lower(${categories.name})`);
  return rows.map(toDto);
};

export const createCategory = async (
  userId: string,
  input: { name: string; type: CategoryType },
): Promise<CategoryDto> => {
  await assertNameAvailable(userId, input.name, input.type);
  const [row] = await db
    .insert(categories)
    .values({ userId, name: input.name, type: input.type })
    .returning();
  return toDto(row);
};

export const renameCategory = async (
  userId: string,
  id: string,
  name: string,
): Promise<CategoryDto> => {
  const existing = await getOwnCategory(userId, id);
  await assertNameAvailable(userId, name, existing.type ?? 'expense', id);
  const [row] = await db
    .update(categories)
    .set({ name })
    .where(and(eq(categories.id, id), eq(categories.userId, userId)))
    .returning();
  return toDto(row);
};

export const deleteCategory = async (userId: string, id: string): Promise<void> => {
  await getOwnCategory(userId, id);
  await db
    .delete(categories)
    .where(and(eq(categories.id, id), eq(categories.userId, userId)));
};