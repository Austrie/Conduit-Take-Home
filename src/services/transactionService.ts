/**
 * Transaction service - handles business logic for transactions and entries
 */

import { v4 as uuidv4 } from 'uuid';
import {
  Transaction,
  Entry,
  CreateTransactionRequest,
  LedgerError
} from '../types';
import { storage } from '../models/storage';
import { accountService } from './accountService';
import { addMoney, isValidMoneyAmount } from '../utils/money';

export class TransactionService {
  /**
   * Create a new transaction with entries
   */
  createTransaction(request: CreateTransactionRequest): Transaction {
    // Validate entries exist
    if (!request.entries || request.entries.length === 0) {
      throw new LedgerError('Transaction must have at least one entry', 400);
    }

    // Validate all referenced accounts exist
    const accountIds = new Set<string>();
    for (const entry of request.entries) {
      if (accountIds.has(entry.account_id)) {
        // Optional: You may want to allow multiple entries for the same account
        // For now, we'll allow it as it's common in accounting
      }
      accountIds.add(entry.account_id);

      // Check if account exists
      accountService.getAccount(entry.account_id); // Will throw if not found
    }

    // Validate entries balance (sum of debits must equal sum of credits)
    this.validateEntriesBalance(request.entries);

    // Create entries with IDs
    const entries: Entry[] = request.entries.map(entry => ({
      ...entry,
      id: uuidv4(),
    }));

    // Create transaction
    const transaction: Transaction = {
      id: request.id || uuidv4(),
      name: request.name,
      entries,
      created_at: new Date(),
    };

    // Apply entries to accounts
    this.applyEntriesToAccounts(entries);

    // Store and return transaction
    return storage.createTransaction(transaction);
  }

  /**
   * Validate that entries balance (sum of debits = sum of credits)
   */
  private validateEntriesBalance(entries: Omit<Entry, 'id'>[]): void {
    let debitSum = 0;
    let creditSum = 0;

    for (const entry of entries) {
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
   * Apply entries to their respective accounts
   * This implements the core double-entry accounting logic
   */
  private applyEntriesToAccounts(entries: Entry[]): void {
    for (const entry of entries) {
      const account = accountService.getAccount(entry.account_id);

      // Calculate the balance change based on the rules:
      // - If account direction = entry direction: increase balance (add)
      // - If account direction ≠ entry direction: decrease balance (subtract)

      let balanceChange: number;
      if (account.direction === entry.direction) {
        // Same direction: increase balance
        balanceChange = entry.amount;
      } else {
        // Different direction: decrease balance
        balanceChange = -entry.amount;
      }

      // Update the account balance
      accountService.updateBalance(entry.account_id, balanceChange);
    }
  }

  /**
   * Get a transaction by ID
   */
  getTransaction(id: string): Transaction {
    const transaction = storage.getTransaction(id);
    if (!transaction) {
      throw new LedgerError(`Transaction with id ${id} not found`, 404);
    }
    return transaction;
  }

  /**
   * Get all transactions
   */
  getAllTransactions(): Transaction[] {
    return storage.getAllTransactions();
  }
}

// Export singleton instance
export const transactionService = new TransactionService();