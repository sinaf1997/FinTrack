import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import * as aiController from './ai.controller';

const chatBody = z.object({
  question: z.string().trim().min(1).max(500),
  timezone: z
    .string()
    .max(100)
    .refine((value) => {
      try {
        new Intl.DateTimeFormat(undefined, { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }, 'Invalid IANA timezone')
    .default('Africa/Addis_Ababa'),
}).strict();

const router = Router();

router.use(requireAuth);
router.get('/health', aiController.health);
router.post('/chat', validate(chatBody, 'body', 'AI_BAD_REQUEST'), aiController.chat);

export default router;
