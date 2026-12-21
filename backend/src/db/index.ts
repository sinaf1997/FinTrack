import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { DATABASE_SSL, DATABASE_URL } from '../config/env';
import * as schema from './schema';

export const client = postgres(DATABASE_URL, {
  ssl: DATABASE_SSL === 'disable' ? false : 'require',
  prepare: false,
});

export const db = drizzle(client, { schema });
