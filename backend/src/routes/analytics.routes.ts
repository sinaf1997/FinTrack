import { Router } from 'express';
import { z } from 'zod';
import * as analyticsController from '../controllers/analytics.controller';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';

const querySchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be YYYY-MM')
    .optional(),
  tz: z
    .string()
    .refine((value) => {
      try {
        new Intl.DateTimeFormat(undefined, { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }, 'Invalid IANA timezone')
    .default('Africa/Addis_Ababa'),
});

const router = Router();

router.use(requireAuth);
router.get('/overview', validate(querySchema, 'query'), analyticsController.getOverview);

export default router;
