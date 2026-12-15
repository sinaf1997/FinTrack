import type { RequestHandler } from 'express';
import * as usersService from './users.service';

export const getMe: RequestHandler = async (request, response) => {
  response.json(await usersService.getUserById(request.user!.id));
};

export const updateMe: RequestHandler = async (request, response) => {
  response.json(await usersService.updateUser(request.user!.id, request.body));
};

export const changePassword: RequestHandler = async (request, response) => {
  const { currentPassword, newPassword } = request.body;
  await usersService.changeUserPassword(request.user!.id, currentPassword, newPassword);
  response.json({ message: 'Password changed successfully.' });
};
