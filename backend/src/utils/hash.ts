import { createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';

export const hashPassword = (password: string): Promise<string> =>
  bcrypt.hash(password, 10);

export const comparePassword = (
  password: string,
  passwordHash: string,
): Promise<boolean> => bcrypt.compare(password, passwordHash);

export const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');
