import { Router } from 'express';
import { z } from 'zod';
import * as controller from '../controllers/savings.controller';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';

const amount = z
  .number({ error: 'Amount must be a number' })
  .positive('Amount must be greater than 0')
  .max(999999999.99, 'Amount is too large')
  .refine((value) => Math.round(value * 100) / 100 === value, {
    message: 'Amount can have at most 2 decimal places',
  });
const name = z.string().trim().min(1, 'Name is required').max(100, 'Name must be at most 100 characters');
const targetDate = z.iso.date('Target date must be YYYY-MM-DD');
const idParams = z.object({ id: z.uuid('Invalid id') });
const contributionParams = z.object({
  id: z.uuid('Invalid id'),
  contributionId: z.uuid('Invalid contribution id'),
});
const createBody = z.object({
  name,
  targetAmount: amount,
  targetDate: targetDate.optional(),
});
const updateBody = z
  .object({
    name: name.optional(),
    targetAmount: amount.optional(),
    targetDate: targetDate.nullable().optional(),
  })
  .refine((input) => Object.keys(input).length > 0, {
    message: 'Provide at least one field to update',
  });
const contributionBody = z.object({
  amount,
  contributedAt: z.iso.datetime({ offset: true, error: 'Invalid contribution date' }).optional(),
  storageMethod: z.enum(['cash', 'bank', 'person', 'other'], {
    error: 'Choose a storage method',
  }),
  bankName: z.string().trim().min(1, 'Bank name is required').max(100, 'Bank name must be at most 100 characters').optional(),
  personName: z.string().trim().max(100, 'Person name must be at most 100 characters').optional(),
  storageDescription: z.string().trim().min(1, 'Description is required').max(200, 'Description must be at most 200 characters').optional(),
  note: z.string().trim().max(500, 'Note must be at most 500 characters').optional(),
}).strict().superRefine((input, context) => {
  if (input.storageMethod === 'bank' && !input.bankName) {
    context.addIssue({ code: 'custom', path: ['bankName'], message: 'Bank name is required' });
  }
  if (input.storageMethod !== 'bank' && input.bankName !== undefined) {
    context.addIssue({ code: 'custom', path: ['bankName'], message: 'Bank name is only allowed for bank storage' });
  }
  if (input.storageMethod !== 'person' && input.personName !== undefined) {
    context.addIssue({ code: 'custom', path: ['personName'], message: 'Person name is only allowed for person storage' });
  }
  if (input.storageMethod === 'other' && !input.storageDescription) {
    context.addIssue({ code: 'custom', path: ['storageDescription'], message: 'Description is required' });
  }
  if (input.storageMethod !== 'other' && input.storageDescription !== undefined) {
    context.addIssue({ code: 'custom', path: ['storageDescription'], message: 'Description is only allowed for other storage' });
  }
});

const router = Router();

router.use(requireAuth);
router.get('/', controller.list);
router.post('/', validate(createBody), controller.create);
router.post('/:id/contributions', validate(idParams, 'params'), validate(contributionBody), controller.createContribution);
router.delete('/:id/contributions/:contributionId', validate(contributionParams, 'params'), controller.removeContribution);
router.get('/:id', validate(idParams, 'params'), controller.getOne);
router.patch('/:id', validate(idParams, 'params'), validate(updateBody), controller.update);
router.delete('/:id', validate(idParams, 'params'), controller.remove);

export default router;
