import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import * as usersController from './users.controller';
import { changePasswordSchema, updateUserSchema } from './users.schema';

const router = Router();

router.use(requireAuth);
router.get('/me', usersController.getMe);
router.patch('/me', validate(updateUserSchema), usersController.updateMe);
router.patch('/me/password', validate(changePasswordSchema), usersController.changePassword);

export default router;
