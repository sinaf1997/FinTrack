import { Router } from 'express';
import { z } from 'zod';
import * as controller from '../controllers/import.controller';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { isValidTimeZone } from '../utils/dates';

const amount = z.number().positive().max(999999999.99).refine((value) => Math.round(value * 100) / 100 === value);
const rowSchema = z.object({
  rowIndex: z.number().int().min(0),
  occurredAt: z.iso.datetime({ offset: true }),
  type: z.enum(['income', 'expense']),
  amount,
  description: z.string().trim().max(200).optional(),
  paymentMethod: z.string().trim().max(50).optional(),
  account: z.string().trim().max(100).optional(),
  categoryId: z.uuid().optional(),
  include: z.boolean().optional(),
});
const bodySchema = z.object({
  tz: z.string().refine(isValidTimeZone).default('Africa/Addis_Ababa'),
  rows: z.array(rowSchema).max(2000),
});

const router = Router();
router.use(requireAuth);
router.post('/preview', validate(bodySchema), controller.preview);
router.post('/commit', validate(bodySchema), controller.commit);
export default router;
