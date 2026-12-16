import type { RequestHandler } from 'express';
import * as categoriesService from '../services/categories.service';

export const list: RequestHandler = async (req, res) => {
  res.json(await categoriesService.listCategories(req.user!.id, res.locals.query.type));
};

export const create: RequestHandler = async (req, res) => {
  res.status(201).json(await categoriesService.createCategory(req.user!.id, req.body));
};

export const rename: RequestHandler = async (req, res) => {
  res.json(
    await categoriesService.renameCategory(req.user!.id, String(req.params.id), req.body.name),
  );
};

export const remove: RequestHandler = async (req, res) => {
  await categoriesService.deleteCategory(req.user!.id, String(req.params.id));
  res.status(204).end();
};