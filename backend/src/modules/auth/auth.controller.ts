import type { RequestHandler } from 'express';
import * as authService from './auth.service';

export const register: RequestHandler = async (request, response) => {
  response.status(201).json(await authService.register(request.body));
};

export const login: RequestHandler = async (request, response) => {
  response.json(await authService.login(request.body));
};

export const refresh: RequestHandler = async (request, response) => {
  response.json(await authService.refresh(request.body.refreshToken));
};

export const forgotPassword: RequestHandler = async (request, response) => {
  await authService.forgotPassword(request.body.email);
  response.json({ message: 'If an account exists for this email, a reset link has been sent.' });
};

export const resetPassword: RequestHandler = async (request, response) => {
  await authService.resetPassword(request.body.token, request.body.password);
  response.json({ message: 'Password has been reset successfully.' });
};
