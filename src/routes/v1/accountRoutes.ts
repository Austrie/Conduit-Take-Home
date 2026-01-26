/**
 * Account routes v1 with architectural improvements
 * Implements senior-level patterns and best practices
 */

import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { validateBody, validateParams, validationSchemas } from '../../middleware/validation';
import { container } from '../../container';
import { CreateAccountRequest } from '../../types';

const router = Router();

/**
 * POST /api/v1/accounts - Create a new account
 */
router.post(
  '/accounts',
  validateBody(validationSchemas.createAccount),
  asyncHandler(async (req, res) => {
    const request: CreateAccountRequest = req.body;

    // Use dependency-injected services
    const { accountRepository, auditService, unitOfWork } = container;

    // Execute in transaction
    const account = await unitOfWork.executeInTransaction(async (uow) => {
      const newAccount = await uow.accounts.create({
        id: request.id || require('uuid').v4(),
        name: request.name,
        direction: request.direction,
        balance: request.balance || 0,
      });

      // Audit log
      await auditService.logAccountCreation(
        newAccount.id,
        newAccount,
        req.id,
        req.context?.userId
      );

      return newAccount;
    });

    res.status(201).json(account);
  })
);

/**
 * GET /api/v1/accounts/:id - Get account by ID
 */
router.get(
  '/accounts/:id',
  validateParams(validationSchemas.accountId),
  asyncHandler(async (req, res) => {
    const { accountRepository } = container;

    const account = await accountRepository.findById(req.params.id);

    if (!account) {
      return res.status(404).json({
        error: 'Account not found',
        requestId: req.id,
      });
    }

    res.json(account);
  })
);

/**
 * GET /api/v1/accounts - List all accounts
 */
router.get(
  '/accounts',
  asyncHandler(async (req, res) => {
    const { accountRepository } = container;

    const accounts = await accountRepository.findAll();

    res.json({
      data: accounts,
      count: accounts.length,
      requestId: req.id,
    });
  })
);

export default router;