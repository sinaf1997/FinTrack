import type { RequestHandler } from 'express';
import * as service from '../services/reports.service';

export const daily: RequestHandler = async (req, res) => {
  const { date, tz } = res.locals.query as { date?: string; tz: string };
  res.json(await service.getDailyReport(req.user!.id, date, tz));
};

export const weekly: RequestHandler = async (req, res) => {
  const { date, tz } = res.locals.query as { date?: string; tz: string };
  res.json(await service.getWeeklyReport(req.user!.id, date, tz));
};

export const monthly: RequestHandler = async (req, res) => {
  const { month, tz } = res.locals.query as { month?: string; tz: string };
  res.json(await service.getMonthlyReport(req.user!.id, month, tz));
};
