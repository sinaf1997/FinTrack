import type { RequestHandler } from 'express';
import * as savingsService from '../services/savings.service';

export const list: RequestHandler = async (req, res) => {
  res.json(await savingsService.listGoals(req.user!.id));
};

export const getOne: RequestHandler = async (req, res) => {
  res.json(await savingsService.getGoal(req.user!.id, String(req.params.id)));
};

export const create: RequestHandler = async (req, res) => {
  res.status(201).json(await savingsService.createGoal(req.user!.id, req.body));
};

export const update: RequestHandler = async (req, res) => {
  res.json(
    await savingsService.updateGoal(req.user!.id, String(req.params.id), req.body),
  );
};

export const remove: RequestHandler = async (req, res) => {
  await savingsService.deleteGoal(req.user!.id, String(req.params.id));
  res.status(204).end();
};

export const createContribution: RequestHandler = async (req, res) => {
  res.status(201).json(
    await savingsService.createContribution(
      req.user!.id,
      String(req.params.id),
      req.body,
    ),
  );
};

export const removeContribution: RequestHandler = async (req, res) => {
  await savingsService.deleteContribution(
    req.user!.id,
    String(req.params.id),
    String(req.params.contributionId),
  );
  res.status(204).end();
};
