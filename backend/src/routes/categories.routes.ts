import { Router } from 'express';
import { z } from 'zod';
import * as controller from '../controllers/categories.controller';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';

const type = z.enum(['income', 'expense']);
const name = z.string().trim().min(1, 'Name is required').max(50, 'Name is too long');

const listQuerySchema = z.object({ type: type.optional() });
const createSchema = z.object({ name, type });
const renameSchema = z.object({ name });
const idParamSchema = z.object({ id: z.uuid('Invalid id') });

const router = Router();

router.use(requireAuth);
router.get('/', validate(listQuerySchema, 'query'), controller.list);
router.post('/', validate(createSchema), controller.create);
router.patch('/:id', validate(idParamSchema, 'params'), validate(renameSchema), controller.rename);
router.delete('/:id', validate(idParamSchema, 'params'), controller.remove);

export default router;