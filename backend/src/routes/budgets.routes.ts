import { Router } from 'express';
import { z } from 'zod';
import * as controller from '../controllers/budgets.controller';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { isValidTimeZone } from '../utils/dates';

const monthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be YYYY-MM');
const amountSchema = z
  .number({ error: 'Amount must be a number' })
  .positive('Amount must be greater than 0')
  .max(999999999.99, 'Amount is too large')
  .refine((value) => Math.round(value * 100) / 100 === value, {
    message: 'Amount can have at most 2 decimal places',
  });
const idParams = z.object({ id: z.uuid('Invalid id') });
const listQuery = z.object({
  month: monthSchema.optional(),
  tz: z.string().refine(isValidTimeZone, 'Invalid IANA timezone').default('Africa/Addis_Ababa'),
});
const createBody = z.object({
  categoryId: z.uuid('Invalid category'),
  month: monthSchema,
  amount: amountSchema,
});
const updateBody = z.object({ amount: amountSchema });
const copyBody = z.object({ fromMonth: monthSchema, toMonth: monthSchema });

const router = Router();

router.use(requireAuth);
router.get('/', validate(listQuery, 'query'), controller.list);
router.post('/', validate(createBody), controller.create);
router.post('/copy', validate(copyBody), controller.copy);
router.patch('/:id', validate(idParams, 'params'), validate(updateBody), controller.update);
router.delete('/:id', validate(idParams, 'params'), controller.remove);

export default router;
