/**
 * Transaction routes v1 with architectural improvements
 * Implements idempotency, validation, and audit logging
 */

import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { validateBody, validateParams, validationSchemas } from '../../middleware/validation';
import { container } from '../../container';
import { CreateTransactionRequest, Entry, LedgerError } from '../../types';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

/**
 * POST /api/v1/transactions - Create a new transaction
 */
router.post(
  '/transactions',
  validateBody(validationSchemas.createTransaction),
  asyncHandler(async (req, res) => {
    const request: CreateTransactionRequest = req.body;
    const idempotencyKey = req.context?.idempotencyKey;

    const { transactionRepository, unitOfWork, auditService } = container;

    // Check idempotency
    if (idempotencyKey) {
      const existing = await transactionRepository.findByIdempotencyKey(idempotencyKey);
      if (existing) {
        // Return existing transaction (idempotent response)
        res.status(200).json(existing);
        return;
      }
    }

    try {
      // Execute in database transaction with rollback support
      const transaction = await unitOfWork.executeInTransaction(async (uow) => {
        // Validate all accounts exist
        for (const entry of request.entries) {
          const account = await uow.accounts.findById(entry.account_id);
          if (!account) {
            throw new LedgerError(`Account ${entry.account_id} not found`, 404);
          }
        }

        // Validate entries balance
        validateEntriesBalance(request.entries);

        // Create transaction
        const newTransaction = await uow.transactions.create({
          id: request.id || uuidv4(),
          name: request.name,
          entries: request.entries.map(entry => ({
            ...entry,
            id: uuidv4(),
          })),
          created_at: new Date(),
          idempotencyKey,
        });

        // Apply entries to accounts
        await applyEntriesToAccounts(uow, newTransaction.entries);

        // Audit log
        await auditService.logTransactionCreation(
          newTransaction.id,
          newTransaction,
          req.id,
          req.context?.userId,
          idempotencyKey
        );

        return newTransaction;
      });

      res.status(201).json(transaction);
    } catch (error) {
      // Audit log failure
      await auditService.logTransactionFailure(
        error as Error,
        request,
        req.id,
        req.context?.userId
      );

      throw error;
    }
  })
);

/**
 * GET /api/v1/transactions/:id - Get transaction by ID
 */
router.get(
  '/transactions/:id',
  validateParams(validationSchemas.transactionId),
  asyncHandler(async (req, res) => {
    const { transactionRepository } = container;

    const transactionId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const transaction = await transactionRepository.findById(transactionId);

    if (!transaction) {
      res.status(404).json({
        error: 'Transaction not found',
        requestId: req.id,
      });
      return;
    }

    res.json(transaction);
  })
);

/**
 * GET /api/v1/transactions - List all transactions
 */
router.get(
  '/transactions',
  asyncHandler(async (req, res) => {
    const { transactionRepository } = container;

    const transactions = await transactionRepository.findAll();

    res.json({
      data: transactions,
      count: transactions.length,
      requestId: req.id,
    });
  })
);

/**
 * Validate that entries balance (sum of debits = sum of credits)
 */
function validateEntriesBalance(entries: Omit<Entry, 'id'>[]): void {
  let debitSum = 0;
  let creditSum = 0;

  for (const entry of entries) {
    if (entry.direction === 'debit') {
      debitSum += entry.amount;
    } else {
      creditSum += entry.amount;
    }
  }

  const difference = Math.abs(debitSum - creditSum);
  if (difference > 0.01) {
    throw new LedgerError(
      `Transaction entries do not balance. Debits: $${debitSum.toFixed(2)}, Credits: $${creditSum.toFixed(2)}`,
      400
    );
  }
}

/**
 * Apply entries to their respective accounts
 */
async function applyEntriesToAccounts(uow: any, entries: Entry[]): Promise<void> {
  const { auditService } = container;

  for (const entry of entries) {
    const account = await uow.accounts.findById(entry.account_id);
    if (!account) {
      throw new LedgerError(`Account ${entry.account_id} not found`, 404);
    }

    const previousBalance = account.balance;

    // Calculate balance change
    let newBalance: number;
    if (account.direction === entry.direction) {
      newBalance = account.balance + entry.amount;
    } else {
      newBalance = account.balance - entry.amount;
    }

    // Update account balance
    await uow.accounts.updateBalance(entry.account_id, newBalance);

    // Audit log balance change
    await auditService.logBalanceChange(
      entry.account_id,
      previousBalance,
      newBalance,
      entry.id
    );
  }
}

export default router;