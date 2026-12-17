import type { RequestHandler } from 'express';
import * as service from '../services/reports.service';
import * as exportService from '../services/reports-export.service';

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

export const exportReport: RequestHandler = async (req, res) => {
  const query = res.locals.query as {
    period: 'daily' | 'weekly' | 'monthly';
    date?: string;
    month?: string;
    tz: string;
  };
  const result = await exportService.exportReport(req.user!.id, query);
  res
    .setHeader('Content-Type', 'text/csv; charset=utf-8')
    .setHeader('Content-Disposition', `attachment; filename="${result.filename}"`)
    .send(result.content);
};
