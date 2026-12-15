import cors from 'cors';
import { sql } from 'drizzle-orm';
import express from 'express';
import helmet from 'helmet';
import { CLIENT_URL } from './config/env';
import { db } from './db';

const app = express();

app.use(helmet());
app.use(cors({ origin: CLIENT_URL }));
app.use(express.json());

app.get('/api/health', async (_request, response, next) => {
  try {
    const [result] = await db.execute(sql`SELECT now() AS "dbTime"`);
    response.json({ status: 'ok', dbTime: result.dbTime });
  } catch (error) {
    next(error);
  }
});

export default app;
