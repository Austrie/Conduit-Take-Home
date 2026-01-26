/**
 * In-memory implementation of Transaction Repository
 * This can be replaced with a real database implementation in production
 */

import { Transaction, LedgerError } from '../../types';
import { ITransactionRepository } from '../interfaces';

export class InMemoryTransactionRepository implements ITransactionRepository {
  private transactions: Map<string, Transaction>;
  private idempotencyKeys: Map<string, string>; // Map of idempotency key to transaction ID

  constructor() {
    this.transactions = new Map();
    this.idempotencyKeys = new Map();
  }

  async findById(id: string): Promise<Transaction | null> {
    return this.transactions.get(id) || null;
  }

  async findAll(): Promise<Transaction[]> {
    return Array.from(this.transactions.values());
  }

  async exists(id: string): Promise<boolean> {
    return this.transactions.has(id);
  }

  async count(): Promise<number> {
    return this.transactions.size;
  }

  async create(transaction: Transaction): Promise<Transaction> {
    if (await this.exists(transaction.id)) {
      throw new LedgerError(`Transaction with id ${transaction.id} already exists`, 409);
    }

    // Store the transaction
    this.transactions.set(transaction.id, { ...transaction });

    // Store idempotency key if provided
    if (transaction.idempotencyKey) {
      this.idempotencyKeys.set(transaction.idempotencyKey, transaction.id);
    }

    return { ...transaction };
  }

  async findByAccountId(accountId: string): Promise<Transaction[]> {
    return Array.from(this.transactions.values())
      .filter(txn =>
        txn.entries.some(entry => entry.account_id === accountId)
      );
  }

  async findByDateRange(startDate: Date, endDate: Date): Promise<Transaction[]> {
    return Array.from(this.transactions.values())
      .filter(txn => {
        const txnDate = new Date(txn.created_at);
        return txnDate >= startDate && txnDate <= endDate;
      });
  }

  async findByIdempotencyKey(key: string): Promise<Transaction | null> {
    const transactionId = this.idempotencyKeys.get(key);
    if (!transactionId) {
      return null;
    }
    return this.findById(transactionId);
  }

  /**
   * Clear all data (useful for testing)
   */
  async clear(): Promise<void> {
    this.transactions.clear();
    this.idempotencyKeys.clear();
  }
}