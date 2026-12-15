import { randomBytes } from 'node:crypto';
import type { QueryResultRow } from 'pg';
import { pool } from '../../config/db';
import { AppError } from '../../middleware/errorHandler';
import { comparePassword, hashPassword, hashToken } from '../../utils/hash';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/jwt';
import { toUser, type UserRecord } from '../users/users.service';
import type { LoginInput, RegisterInput } from './auth.schema';

type AuthUserRow = QueryResultRow & {
  id: string;
  name: string;
  email: string;
  password_hash?: string;
  role: 'user' | 'admin' | null;
  currency: string | null;
  created_at: Date | string | null;
};

type AuthResult = {
  user: UserRecord;
  accessToken: string;
  refreshToken: string;
};

const createAuthResult = (row: AuthUserRow): AuthResult => {
  const user = toUser(row);
  return {
    user,
    accessToken: signAccessToken(user.id, user.role),
    refreshToken: signRefreshToken(user.id, user.role),
  };
};

export const register = async (input: RegisterInput): Promise<AuthResult> => {
  const passwordHash = await hashPassword(input.password);
  try {
    const result = await pool.query<AuthUserRow>(
      `INSERT INTO users (name, email, password_hash, currency)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role, currency, created_at`,
      [input.name, input.email, passwordHash, input.currency ?? 'ETB'],
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error('User insert did not return a row');
    }
    return createAuthResult(row);
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === '23505'
    ) {
      throw new AppError(409, 'Email is already registered');
    }
    throw error;
  }
};

export const login = async (input: LoginInput): Promise<AuthResult> => {
  const result = await pool.query<AuthUserRow>(
    `SELECT id, name, email, password_hash, role, currency, created_at
     FROM users WHERE email = $1`,
    [input.email],
  );
  const row = result.rows[0];
  if (!row?.password_hash || !(await comparePassword(input.password, row.password_hash))) {
    throw new AppError(401, 'Invalid email or password');
  }
  return createAuthResult(row);
};

export const refresh = async (rawRefreshToken: string): Promise<{
  accessToken: string;
  refreshToken: string;
}> => {
  let payload;
  try {
    payload = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new AppError(401, 'Invalid or expired refresh token');
  }

  const result = await pool.query<AuthUserRow>(
    `SELECT id, name, email, role, currency, created_at
     FROM users WHERE id = $1`,
    [payload.sub],
  );
  const row = result.rows[0];
  if (!row) {
    throw new AppError(401, 'Invalid or expired refresh token');
  }
  const user = toUser(row);
  return {
    accessToken: signAccessToken(user.id, user.role),
    refreshToken: signRefreshToken(user.id, user.role),
  };
};

export const forgotPassword = async (email: string): Promise<void> => {
  const result = await pool.query<{ id: string }>(
    'SELECT id FROM users WHERE email = $1',
    [email],
  );
  const row = result.rows[0];
  if (!row) {
    return;
  }

  const token = randomBytes(32).toString('hex');
  await pool.query(
    `UPDATE users
     SET reset_token_hash = $2, reset_token_expires = NOW() + INTERVAL '30 minutes'
     WHERE id = $1`,
    [row.id, hashToken(token)],
  );
  console.log(`Password reset link: http://localhost:5173/reset-password?token=${token}`);
};

export const resetPassword = async (token: string, password: string): Promise<void> => {
  const passwordHash = await hashPassword(password);
  const result = await pool.query<{ id: string }>(
    `UPDATE users
     SET password_hash = $2, reset_token_hash = NULL, reset_token_expires = NULL
     WHERE reset_token_hash = $1 AND reset_token_expires > NOW()
     RETURNING id`,
    [hashToken(token), passwordHash],
  );
  if (!result.rows[0]) {
    throw new AppError(400, 'Invalid or expired reset token');
  }
};
