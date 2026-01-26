/**
 * In-memory implementation of Unit of Work pattern
 * Provides transaction management with rollback capability
 */

import { IUnitOfWork, IAccountRepository, ITransactionRepository } from '../interfaces';
import { InMemoryAccountRepository } from './InMemoryAccountRepository';
import { InMemoryTransactionRepository } from './InMemoryTransactionRepository';
import { Account, Transaction } from '../../types';

interface TransactionLog {
  type: 'account' | 'transaction';
  operation: 'create' | 'update' | 'delete';
  id: string;
  previousState?: Account | Transaction;
  newState?: Account | Transaction;
}

export class InMemoryUnitOfWork implements IUnitOfWork {
  private _accounts: InMemoryAccountRepository;
  private _transactions: InMemoryTransactionRepository;
  private isInTransaction: boolean = false;
  private transactionLog: TransactionLog[] = [];
  private snapshots: {
    accounts: Map<string, Account>;
    transactions: Map<string, Transaction>;
  } | null = null;

  constructor(
    accountRepo: InMemoryAccountRepository,
    transactionRepo: InMemoryTransactionRepository
  ) {
    this._accounts = accountRepo;
    this._transactions = transactionRepo;
  }

  get accounts(): IAccountRepository {
    return this._accounts;
  }

  get transactions(): ITransactionRepository {
    return this._transactions;
  }

  async beginTransaction(): Promise<void> {
    if (this.isInTransaction) {
      throw new Error('Transaction already in progress');
    }

    this.isInTransaction = true;
    this.transactionLog = [];

    // Create snapshots of current state for potential rollback
    this.snapshots = {
      accounts: new Map(await this.getAccountsSnapshot()),
      transactions: new Map(await this.getTransactionsSnapshot()),
    };
  }

  async commit(): Promise<void> {
    if (!this.isInTransaction) {
      throw new Error('No transaction in progress');
    }

    // Clear transaction state
    this.isInTransaction = false;
    this.transactionLog = [];
    this.snapshots = null;
  }

  async rollback(): Promise<void> {
    if (!this.isInTransaction) {
      throw new Error('No transaction in progress');
    }

    if (this.snapshots) {
      // Restore previous state
      await this.restoreSnapshot(this.snapshots);
    }

    // Clear transaction state
    this.isInTransaction = false;
    this.transactionLog = [];
    this.snapshots = null;
  }

  async executeInTransaction<T>(
    fn: (uow: IUnitOfWork) => Promise<T>
  ): Promise<T> {
    await this.beginTransaction();

    try {
      const result = await fn(this);
      await this.commit();
      return result;
    } catch (error) {
      await this.rollback();
      throw error;
    }
  }

  /**
   * Helper method to get current accounts snapshot
   */
  private async getAccountsSnapshot(): Promise<[string, Account][]> {
    const accounts = await this._accounts.findAll();
    return accounts.map(acc => [acc.id, { ...acc }]);
  }

  /**
   * Helper method to get current transactions snapshot
   */
  private async getTransactionsSnapshot(): Promise<[string, Transaction][]> {
    const transactions = await this._transactions.findAll();
    return transactions.map(txn => [txn.id, { ...txn }]);
  }

  /**
   * Restore from snapshot during rollback
   */
  private async restoreSnapshot(snapshot: {
    accounts: Map<string, Account>;
    transactions: Map<string, Transaction>;
  }): Promise<void> {
    // Clear current state
    await this._accounts.clear();
    await this._transactions.clear();

    // Restore accounts
    for (const account of snapshot.accounts.values()) {
      await this._accounts.create(account);
    }

    // Restore transactions
    for (const transaction of snapshot.transactions.values()) {
      await this._transactions.create(transaction);
    }
  }

  /**
   * Log an operation for potential rollback
   */
  logOperation(log: TransactionLog): void {
    if (this.isInTransaction) {
      this.transactionLog.push(log);
    }
  }
}