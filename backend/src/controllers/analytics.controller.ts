import type { RequestHandler } from 'express';
import * as analyticsService from '../services/analytics.service';

export const getOverview: RequestHandler = async (req, res) => {
  const { month, tz } = res.locals.query as { month?: string; tz: string };
  res.json(await analyticsService.getOverview(req.user!.id, month, tz));
};
