import { Router } from 'express';
import { z } from 'zod';
import * as controller from '../controllers/transactions.controller';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';

const type = z.enum(['income', 'expense']);
const isoDate = z.iso.datetime({ offset: true, error: 'Invalid date' });

const amount = z
  .number({ error: 'Amount must be a number' })
  .positive('Amount must be greater than 0')
  .max(999999999.99, 'Amount is too large')
  .refine((value) => Math.round(value * 100) / 100 === value, {
    message: 'Amount can have at most 2 decimal places',
  });

// trims, turns '' into null, null/undefined allowed (null clears a field on update)
const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be at most ${max} characters`)
    .transform((value) => (value === '' ? null : value))
    .nullable()
    .optional();

const baseSchema = z.object({
  type,
  amount,
  categoryId: z.uuid('Invalid category').nullable().optional(),
  source: text(100),
  description: text(200),
  paymentMethod: text(50),
  account: text(100),
  notes: text(500),
  occurredAt: isoDate.optional(),
});

const createSchema = baseSchema;

const updateSchema = baseSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

const listQuerySchema = z.object({
  type: type.optional(),
  categoryId: z.uuid('Invalid category').optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const idParamSchema = z.object({ id: z.uuid('Invalid id') });

const router = Router();

router.use(requireAuth);
router.get('/', validate(listQuerySchema, 'query'), controller.list);
router.post('/', validate(createSchema), controller.create);
router.get('/:id', validate(idParamSchema, 'params'), controller.getOne);
router.patch('/:id', validate(idParamSchema, 'params'), validate(updateSchema), controller.update);
router.delete('/:id', validate(idParamSchema, 'params'), controller.remove);

export default router;