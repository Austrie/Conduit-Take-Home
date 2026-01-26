/**
 * Account routes
 */

import { Router, Request, Response } from 'express';
import { accountService } from '../services/accountService';
import { CreateAccountRequest } from '../types';
import { rateLimiters } from '../middleware/rateLimiter';

const router = Router();

/**
 * POST /accounts - Create a new account
 */
router.post('/accounts', rateLimiters.accountCreation, (req: Request, res: Response) => {
  try {
    const request: CreateAccountRequest = req.body;
    const account = accountService.createAccount(request);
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
router.get('/accounts/:id', rateLimiters.readOperations, (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const account = accountService.getAccount(id);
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
router.get('/accounts', rateLimiters.readOperations, (_req: Request, res: Response) => {
  try {
    const accounts = accountService.getAllAccounts();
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