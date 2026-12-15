import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

export const validate = (schema: ZodType): RequestHandler => (request, response, next) => {
  const result = schema.safeParse(request.body);
  if (!result.success) {
    response.status(400).json({
      message: 'Validation failed',
      errors: result.error.issues.map(({ code, path, message }) => ({
        code,
        path,
        message,
      })),
    });
    return;
  }

  request.body = result.data;
  next();
};
