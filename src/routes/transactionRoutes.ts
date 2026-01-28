/**
 * Transaction routes
 */

import { Router, Request, Response } from 'express';
import { transactionServiceV2 } from '../services/transactionServiceV2';
import { CreateTransactionRequest } from '../types';
import { rateLimiters } from '../middleware/rateLimiter';
import { convertRequestMoney, convertResponseMoney } from '../middleware/moneyConversion';

const router = Router();

// Apply money conversion middleware to all routes
router.use(convertResponseMoney());

/**
 * POST /transactions - Create a new transaction
 */
router.post('/transactions', rateLimiters.transactionCreation, convertRequestMoney([]), async (req: Request, res: Response) => {
  try {
    const request: CreateTransactionRequest = req.body;

    // Extract idempotency key from headers if provided
    const idempotencyKey = req.headers['idempotency-key'] as string;
    if (idempotencyKey) {
      request.idempotencyKey = idempotencyKey;
    }

    const transaction = await transactionServiceV2.createTransaction(request);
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
router.get('/transactions/:id', rateLimiters.readOperations, async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const transaction = await transactionServiceV2.getTransaction(id);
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
router.get('/transactions', rateLimiters.readOperations, async (_req: Request, res: Response) => {
  try {
    const transactions = await transactionServiceV2.getAllTransactions();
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