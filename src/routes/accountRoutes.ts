/**
 * Account routes
 */

import { Router, Request, Response } from 'express';
import { accountServiceV2 } from '../services/accountServiceV2';
import { CreateAccountRequest } from '../types';
import { rateLimiters } from '../middleware/rateLimiter';
import { convertRequestMoney, convertResponseMoney } from '../middleware/moneyConversion';

const router = Router();

// Apply money conversion middleware to all routes
router.use(convertResponseMoney());

/**
 * POST /accounts - Create a new account
 */
router.post('/accounts', rateLimiters.accountCreation, convertRequestMoney(['balance']), async (req: Request, res: Response) => {
  try {
    const request: CreateAccountRequest = req.body;
    const account = await accountServiceV2.createAccount(request);
    res.status(201).json(account);
  } catch (error: any) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({
      error: error.message,
      details: error.details,
    });
  }
});

/**
 * GET /accounts/:id - Get an account by ID
 */
router.get('/accounts/:id', rateLimiters.readOperations, async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const account = await accountServiceV2.getAccount(id);
    res.json(account);
  } catch (error: any) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({
      error: error.message,
      details: error.details,
    });
  }
});

/**
 * GET /accounts - Get all accounts (optional, for debugging/testing)
 */
router.get('/accounts', rateLimiters.readOperations, async (_req: Request, res: Response) => {
  try {
    const accounts = await accountServiceV2.getAllAccounts();
    res.json(accounts);
  } catch (error: any) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({
      error: error.message,
      details: error.details,
    });
  }
});

export default router;