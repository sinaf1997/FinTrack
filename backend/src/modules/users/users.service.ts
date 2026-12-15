import type { QueryResultRow } from 'pg';
import { pool } from '../../config/db';
import { AppError } from '../../middleware/errorHandler';
import { comparePassword, hashPassword } from '../../utils/hash';

export type UserRecord = {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  currency: string;
  createdAt: string;
};

type UserRow = QueryResultRow & {
  id: string;
  name: string;
  email: string;
  password_hash?: string;
  role: 'user' | 'admin' | null;
  currency: string | null;
  created_at: Date | string | null;
};

export const toUser = (row: UserRow): UserRecord => ({
  id: row.id,
  name: row.name,
  email: row.email,
  role: row.role ?? 'user',
  currency: row.currency ?? 'ETB',
  createdAt: row.created_at ? new Date(row.created_at).toISOString() : '',
});

export const getUserById = async (id: string): Promise<UserRecord> => {
  const result = await pool.query<UserRow>(
    `SELECT id, name, email, role, currency, created_at
     FROM users WHERE id = $1`,
    [id],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError(404, 'User not found');
  }
  return toUser(row);
};

export const updateUser = async (
  id: string,
  input: { name?: string; currency?: string },
): Promise<UserRecord> => {
  const result = await pool.query<UserRow>(
    `UPDATE users
     SET name = COALESCE($2, name), currency = COALESCE($3, currency)
     WHERE id = $1
     RETURNING id, name, email, role, currency, created_at`,
    [id, input.name ?? null, input.currency ?? null],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError(404, 'User not found');
  }
  return toUser(row);
};

export const changeUserPassword = async (
  id: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> => {
  const result = await pool.query<UserRow>(
    'SELECT id, name, email, password_hash, role, currency, created_at FROM users WHERE id = $1',
    [id],
  );
  const row = result.rows[0];
  if (!row?.password_hash) {
    throw new AppError(404, 'User not found');
  }

  if (!(await comparePassword(currentPassword, row.password_hash))) {
    throw new AppError(400, 'Current password is incorrect');
  }

  const passwordHash = await hashPassword(newPassword);
  await pool.query('UPDATE users SET password_hash = $2 WHERE id = $1', [id, passwordHash]);
};
