import { Router } from 'express';
import { z } from 'zod';
import * as controller from '../controllers/reports.controller';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { isValidTimeZone } from '../utils/dates';

const validDate = (value: string) => {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};
const dateSchema = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
  .refine(validDate, 'Date must be a valid calendar date')
  .optional();
const monthSchema = z.string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be YYYY-MM')
  .optional();
const timezone = z.string().refine(isValidTimeZone, 'Invalid IANA timezone').default('Africa/Addis_Ababa');
const exportQuery = z.object({
  period: z.enum(['daily', 'weekly', 'monthly']),
  date: dateSchema,
  month: monthSchema,
  tz: timezone,
}).superRefine((query, context) => {
  if (query.period === 'monthly' && !query.month) {
    context.addIssue({ code: 'custom', path: ['month'], message: 'Month is required for monthly export' });
  }
  if (query.period !== 'monthly' && !query.date) {
    context.addIssue({ code: 'custom', path: ['date'], message: 'Date is required for daily and weekly export' });
  }
});

const router = Router();
router.use(requireAuth);
router.get('/daily', validate(z.object({ date: dateSchema, tz: timezone }), 'query'), controller.daily);
router.get('/weekly', validate(z.object({ date: dateSchema, tz: timezone }), 'query'), controller.weekly);
router.get('/monthly', validate(z.object({ month: monthSchema, tz: timezone }), 'query'), controller.monthly);
router.get('/export', validate(exportQuery, 'query'), controller.exportReport);

export default router;
