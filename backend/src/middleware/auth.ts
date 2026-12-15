import type { RequestHandler } from 'express';
import { verifyAccessToken } from '../utils/jwt';

export const requireAuth: RequestHandler = (request, response, next) => {
  const authorization = request.header('Authorization');
  const [scheme, token] = authorization?.split(' ') ?? [];

  if (scheme !== 'Bearer' || !token) {
    response.status(401).json({ message: 'Authentication required' });
    return;
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    response.status(401).json({ message: 'Invalid or expired access token' });
    return;
  }

  request.user = { id: payload.sub, role: payload.role };
  next();
};
