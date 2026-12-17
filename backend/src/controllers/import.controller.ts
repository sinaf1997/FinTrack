import type { RequestHandler } from 'express';
import * as service from '../services/import.service';

export const preview: RequestHandler = async (req, res) => {
  const { tz, rows } = req.body as { tz: string; rows: service.ImportRow[] };
  res.json(await service.previewImport(req.user!.id, tz, rows));
};

export const commit: RequestHandler = async (req, res) => {
  const { tz, rows } = req.body as { tz: string; rows: service.ImportRow[] };
  res.json(await service.commitImport(req.user!.id, tz, rows));
};
