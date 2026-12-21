import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('DATABASE_URL must be set to configure Drizzle Kit');
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  migrations: {
    schema: 'drizzle',
    table: '__drizzle_migrations',
  },
  dbCredentials: {
    url: databaseUrl,
    ssl: (process.env.DATABASE_SSL?.trim().toLowerCase() ?? 'require') === 'disable'
      ? 'disable'
      : 'require',
  },
});
