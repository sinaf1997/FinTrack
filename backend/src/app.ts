import cors from 'cors';
import { sql } from 'drizzle-orm';
import express from 'express';
import helmet from 'helmet';
import { CLIENT_URL } from './config/env';
import { db } from './db';
import { errorHandler } from './middleware/errorHandler';
import authRoutes from './modules/auth/auth.routes';
import usersRoutes from './modules/users/users.routes';
import analyticsRoutes from './routes/analytics.routes';
import budgetsRoutes from './routes/budgets.routes';
import categoriesRoutes from './routes/categories.routes';
import savingsRoutes from './routes/savings.routes';
import transactionsRoutes from './routes/transactions.routes';

const app = express();

app.use(helmet());
app.use(cors({ origin: CLIENT_URL }));
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);

app.use('/api/categories', categoriesRoutes);
app.use('/api/transactions', transactionsRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/budgets', budgetsRoutes);
app.use('/api/savings', savingsRoutes);

app.get('/api/health', async (_request, response, next) => {
  try {
    const [result] = await db.execute(sql`SELECT now() AS "dbTime"`);
    response.json({ status: 'ok', dbTime: result.dbTime });
  } catch (error) {
    next(error);
  }
});

app.use(errorHandler);

export default app;
