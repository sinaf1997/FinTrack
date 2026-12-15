import jwt, { type JwtPayload } from 'jsonwebtoken';
import { JWT_REFRESH_SECRET, JWT_SECRET } from '../config/env';

export type TokenPayload = {
  sub: string;
  role: 'user' | 'admin';
};

const isTokenPayload = (payload: string | JwtPayload): payload is JwtPayload & TokenPayload =>
  typeof payload !== 'string' &&
  typeof payload.sub === 'string' &&
  (payload.role === 'user' || payload.role === 'admin');

export const signAccessToken = (userId: string, role: TokenPayload['role']): string =>
  jwt.sign({ role }, JWT_SECRET, { subject: userId, expiresIn: '15m' });

export const signRefreshToken = (userId: string, role: TokenPayload['role']): string =>
  jwt.sign({ role }, JWT_REFRESH_SECRET, { subject: userId, expiresIn: '7d' });

export const verifyAccessToken = (token: string): TokenPayload => {
  const payload = jwt.verify(token, JWT_SECRET);
  if (!isTokenPayload(payload)) {
    throw new Error('Invalid access token payload');
  }
  return { sub: payload.sub, role: payload.role };
};

export const verifyRefreshToken = (token: string): TokenPayload => {
  const payload = jwt.verify(token, JWT_REFRESH_SECRET);
  if (!isTokenPayload(payload)) {
    throw new Error('Invalid refresh token payload');
  }
  return { sub: payload.sub, role: payload.role };
};
