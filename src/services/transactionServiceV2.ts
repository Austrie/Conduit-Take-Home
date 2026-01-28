/**
 * Transaction service V2 - with proper transaction isolation using Unit of Work
 */

import { v4 as uuidv4 } from 'uuid';
import {
  Transaction,
  Entry,
  CreateTransactionRequest,
  LedgerError
} from '../types';
import { addMoney, isValidMoneyAmount, subtractMoney } from '../utils/money';
import { IUnitOfWork } from '../repositories/interfaces';
import { repositoryManager } from '../repositories/repositoryManager';

export class TransactionServiceV2 {
  constructor() {}

  /**
   * Create a new transaction with entries using proper isolation
   */
  async createTransaction(request: CreateTransactionRequest): Promise<Transaction> {
    const unitOfWork = repositoryManager.createUnitOfWork();
    return unitOfWork.executeInTransaction(async (uow) => {
      // Check for idempotency key if provided
      if (request.idempotencyKey) {
        const existingTransaction = await uow.transactions.findByIdempotencyKey(request.idempotencyKey);
        if (existingTransaction) {
          return existingTransaction;
        }
      }

      // Generate transaction ID
      const transactionId = request.id || uuidv4();

      // Validate that entries exist
      if (!request.entries) {
        throw new LedgerError('Transaction must include entries field', 400);
      }

      // Validate entries first
      await this.validateEntriesWithAccounts(request.entries, uow);

      // Create entry objects
      const entries: Entry[] = request.entries.map(entry => ({
        ...entry,
        id: uuidv4(),
      }));

      // Apply entries to accounts within the transaction
      await this.applyEntriesToAccountsAtomic(entries, uow);

      // Create the transaction record
      const transaction: Transaction = {
        id: transactionId,
        name: request.name,
        entries,
        created_at: new Date(),
        idempotencyKey: request.idempotencyKey,
      };

      // Save the transaction
      await uow.transactions.create(transaction);

      return transaction;
    });
  }

  /**
   * Validate that entries balance and accounts exist
   */
  private async validateEntriesWithAccounts(entries: any[], uow: IUnitOfWork): Promise<void> {
    if (entries.length === 0) {
      throw new LedgerError('Transaction must have at least one entry', 400);
    }

    let debitSum = 0;
    let creditSum = 0;

    for (const entry of entries) {
      // Check if account exists
      const account = await uow.accounts.findById(entry.account_id);
      if (!account) {
        throw new LedgerError(`Account with id ${entry.account_id} not found`, 404);
      }

      // Validate direction
      if (!['debit', 'credit'].includes(entry.direction)) {
        throw new LedgerError('Invalid entry direction. Must be either "debit" or "credit"', 400);
      }

      // Validate that amount is a positive integer (cents)
      if (!isValidMoneyAmount(entry.amount) || entry.amount <= 0) {
        throw new LedgerError('Entry amount must be a positive integer (cents)', 400);
      }

      if (entry.direction === 'debit') {
        debitSum = addMoney(debitSum, entry.amount);
      } else {
        creditSum = addMoney(creditSum, entry.amount);
      }
    }

    // Check if debits equal credits (exact match with integer arithmetic)
    if (debitSum !== creditSum) {
      throw new LedgerError(
        `Transaction entries do not balance. Debits: ${debitSum} cents, Credits: ${creditSum} cents`,
        400
      );
    }
  }

  /**
   * Apply entries to their respective accounts atomically
   * This implements the core double-entry accounting logic with proper isolation
   */
  private async applyEntriesToAccountsAtomic(entries: Entry[], uow: IUnitOfWork): Promise<void> {
    for (const entry of entries) {
      // Get account with current version for optimistic locking
      const account = await uow.accounts.findById(entry.account_id);
      if (!account) {
        throw new LedgerError(`Account with id ${entry.account_id} not found`, 404);
      }

      // Calculate the balance change based on the rules:
      // - If account direction = entry direction: increase balance (add)
      // - If account direction ≠ entry direction: decrease balance (subtract)
      let newBalance: number;
      if (account.direction === entry.direction) {
        // Same direction: increase balance
        newBalance = addMoney(account.balance, entry.amount);
      } else {
        // Different direction: decrease balance
        newBalance = subtractMoney(account.balance, entry.amount);
      }

      // Check for negative balance protection
      if (newBalance < 0 && !account.allowNegativeBalance) {
        throw new LedgerError(
          `Insufficient funds in account ${entry.account_id}. Balance would be ${newBalance} cents`,
          400,
          {
            accountId: entry.account_id,
            currentBalance: account.balance,
            attemptedChange: entry.amount,
            resultingBalance: newBalance
          }
        );
      }

      // Update the account balance with version check for optimistic locking
      await uow.accounts.updateBalance(entry.account_id, newBalance, account.version);
    }
  }

  /**
   * Get a transaction by ID
   */
  async getTransaction(id: string): Promise<Transaction> {
    const transactionRepo = repositoryManager.getTransactionRepository();
    const transaction = await transactionRepo.findById(id);
    if (!transaction) {
      throw new LedgerError(`Transaction with id ${id} not found`, 404);
    }
    return transaction;
  }

  /**
   * Get all transactions
   */
  async getAllTransactions(): Promise<Transaction[]> {
    const transactionRepo = repositoryManager.getTransactionRepository();
    return transactionRepo.findAll();
  }
}

// Export singleton instance
export const transactionServiceV2 = new TransactionServiceV2();