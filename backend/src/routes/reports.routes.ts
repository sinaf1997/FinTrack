import { Router } from 'express';
import { z } from 'zod';
import * as controller from '../controllers/reports.controller';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { isValidTimeZone } from '../utils/dates';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD').optional();
const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be YYYY-MM').optional();
const timezone = z.string().refine(isValidTimeZone, 'Invalid IANA timezone').default('Africa/Addis_Ababa');

const router = Router();
router.use(requireAuth);
router.get('/daily', validate(z.object({ date: dateSchema, tz: timezone }), 'query'), controller.daily);
router.get('/weekly', validate(z.object({ date: dateSchema, tz: timezone }), 'query'), controller.weekly);
router.get('/monthly', validate(z.object({ month: monthSchema, tz: timezone }), 'query'), controller.monthly);

export default router;
