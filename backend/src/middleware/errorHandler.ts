import type { ErrorRequestHandler } from 'express';

export class AppError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof AppError) {
    response.status(error.status).json({
      ...(error.code ? { code: error.code } : {}),
      message: error.message,
    });
    return;
  }

  console.error(error);
  response.status(500).json({ message: 'Internal server error' });
};
