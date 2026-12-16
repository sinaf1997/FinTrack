import type { RequestHandler } from 'express';
import * as transactionsService from '../services/transactions.service';

export const list: RequestHandler = async (req, res) => {
  res.json(await transactionsService.listTransactions(req.user!.id, res.locals.query));
};

export const getOne: RequestHandler = async (req, res) => {
  res.json(await transactionsService.getTransaction(req.user!.id, String(req.params.id)));
};

export const create: RequestHandler = async (req, res) => {
  res.status(201).json(await transactionsService.createTransaction(req.user!.id, req.body));
};

export const update: RequestHandler = async (req, res) => {
  res.json(
    await transactionsService.updateTransaction(req.user!.id, String(req.params.id), req.body),
  );
};

export const remove: RequestHandler = async (req, res) => {
  await transactionsService.deleteTransaction(req.user!.id, String(req.params.id));
  res.status(204).end();
};