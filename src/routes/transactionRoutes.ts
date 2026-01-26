/**
 * Transaction routes
 */

import { Router, Request, Response } from 'express';
import { transactionService } from '../services/transactionService';
import { CreateTransactionRequest } from '../types';
import { rateLimiters } from '../middleware/rateLimiter';

const router = Router();

/**
 * POST /transactions - Create a new transaction
 */
router.post('/transactions', rateLimiters.transactionCreation, (req: Request, res: Response) => {
  try {
    const request: CreateTransactionRequest = req.body;
    const transaction = transactionService.createTransaction(request);
    res.status(201).json(transaction);
  } catch (error: any) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({
      error: error.message,
      details: error.details,
    });
  }
});

/**
 * GET /transactions/:id - Get a transaction by ID (optional endpoint)
 */
router.get('/transactions/:id', rateLimiters.readOperations, (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const transaction = transactionService.getTransaction(id);
    res.json(transaction);
  } catch (error: any) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({
      error: error.message,
      details: error.details,
    });
  }
});

/**
 * GET /transactions - Get all transactions (optional, for debugging/testing)
 */
router.get('/transactions', rateLimiters.readOperations, (_req: Request, res: Response) => {
  try {
    const transactions = transactionService.getAllTransactions();
    res.json(transactions);
  } catch (error: any) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({
      error: error.message,
      details: error.details,
    });
  }
});

export default router;