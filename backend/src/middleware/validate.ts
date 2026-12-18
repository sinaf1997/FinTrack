import type { RequestHandler } from 'express';
import type { z } from 'zod';

type Source = 'body' | 'query' | 'params';

export const validate =
  (schema: z.ZodType, source: Source = 'body', errorCode?: string): RequestHandler =>
  (req, res, next) => {
    const input = source === 'body' ? (req.body ?? {}) : req[source];
    const result = schema.safeParse(input);

    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      res.status(400).json({
        ...(errorCode ? { code: errorCode } : {}),
        message: errors[0]?.message ?? 'Invalid request',
        errors,
      });
      return;
    }

    if (source === 'body') {
      req.body = result.data;
    } else {
      res.locals[source] = result.data;
    }
    next();
  };