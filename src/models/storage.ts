/**
 * In-memory storage implementation for the ledger system
 */

import { Account, Transaction, LedgerError } from '../types';

/**
 * In-memory storage class for accounts and transactions
 */
export class Storage {
  private accounts: Map<string, Account>;
  private transactions: Map<string, Transaction>;

  constructor() {
    this.accounts = new Map();
    this.transactions = new Map();
  }

  // Account operations
  /**
   * Create a new account
   */
  createAccount(account: Account): Account {
    if (this.accounts.has(account.id)) {
      throw new LedgerError(`Account with id ${account.id} already exists`, 409);
    }
    this.accounts.set(account.id, account);
    return account;
  }

  /**
   * Get an account by ID
   */
  getAccount(id: string): Account | undefined {
    return this.accounts.get(id);
  }

  /**
   * Update an account
   */
  updateAccount(id: string, updates: Partial<Account>): Account {
    const account = this.accounts.get(id);
    if (!account) {
      throw new LedgerError(`Account with id ${id} not found`, 404);
    }

    const updatedAccount = { ...account, ...updates };
    this.accounts.set(id, updatedAccount);
    return updatedAccount;
  }

  /**
   * Get all accounts
   */
  getAllAccounts(): Account[] {
    return Array.from(this.accounts.values());
  }

  // Transaction operations
  /**
   * Create a new transaction
   */
  createTransaction(transaction: Transaction): Transaction {
    if (this.transactions.has(transaction.id)) {
      throw new LedgerError(`Transaction with id ${transaction.id} already exists`, 409);
    }
    this.transactions.set(transaction.id, transaction);
    return transaction;
  }

  /**
   * Get a transaction by ID
   */
  getTransaction(id: string): Transaction | undefined {
    return this.transactions.get(id);
  }

  /**
   * Get all transactions
   */
  getAllTransactions(): Transaction[] {
    return Array.from(this.transactions.values());
  }

  /**
   * Clear all data (useful for testing)
   */
  clear(): void {
    this.accounts.clear();
    this.transactions.clear();
  }

  /**
   * Get storage statistics
   */
  getStats(): { accountsCount: number; transactionsCount: number } {
    return {
      accountsCount: this.accounts.size,
      transactionsCount: this.transactions.size,
    };
  }
}

// Singleton instance
export const storage = new Storage();