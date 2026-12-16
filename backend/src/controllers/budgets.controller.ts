import type { RequestHandler } from 'express';
import * as budgetsService from '../services/budgets.service';

export const list: RequestHandler = async (req, res) => {
  const { month, tz } = res.locals.query as { month?: string; tz: string };
  res.json(await budgetsService.listBudgets(req.user!.id, month, tz));
};

export const create: RequestHandler = async (req, res) => {
  res.status(201).json(await budgetsService.createBudget(req.user!.id, req.body));
};

export const update: RequestHandler = async (req, res) => {
  res.json(
    await budgetsService.updateBudget(req.user!.id, String(req.params.id), req.body.amount),
  );
};

export const remove: RequestHandler = async (req, res) => {
  await budgetsService.deleteBudget(req.user!.id, String(req.params.id));
  res.status(204).end();
};

export const copy: RequestHandler = async (req, res) => {
  res.json(
    await budgetsService.copyBudgets(req.user!.id, req.body.fromMonth, req.body.toMonth),
  );
};
