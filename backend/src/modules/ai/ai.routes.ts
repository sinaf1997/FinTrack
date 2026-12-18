import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { isValidTimeZone } from '../../utils/dates';
import * as aiController from './ai.controller';

const chatBody = z.object({
  question: z.string().trim().min(1).max(500),
  timezone: z
    .string()
    .max(100)
    .refine(isValidTimeZone, 'Invalid IANA timezone')
    .default('Africa/Addis_Ababa'),
}).strict();

const educationChatBody = z.object({
  question: z.string().trim().min(1).max(500),
}).strict();

const router = Router();

router.use(requireAuth);
router.get('/health', aiController.health);
router.post('/chat', validate(chatBody, 'body', 'AI_BAD_REQUEST'), aiController.chat);
router.post(
  '/education/chat',
  validate(educationChatBody, 'body', 'AI_BAD_REQUEST'),
  aiController.educationChat,
);

export default router;
