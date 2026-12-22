import { Pool } from 'pg';
import { DATABASE_SSL, DATABASE_URL } from './env';

export const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: DATABASE_SSL === 'disable' ? false : { rejectUnauthorized: false },
});
