import type { RequestHandler } from 'express';
import * as aiService from './ai.service';

export const chat: RequestHandler = async (req, res) => {
  res.json(
    await aiService.chat(
      req.user!.id,
      req.body.question,
      req.body.timezone,
    ),
  );
};

export const health: RequestHandler = async (_req, res) => {
  res.json(await aiService.health());
};

export const educationChat: RequestHandler = async (req, res) => {
  res.json(await aiService.educationChat(req.user!.id, req.body.question));
};
