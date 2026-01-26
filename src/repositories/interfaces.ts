/**
 * Repository interfaces for database abstraction
 * This follows the repository pattern to decouple business logic from data access
 */

import { Account, Transaction } from '../types';

/**
 * Base repository interface with common CRUD operations
 */
export interface BaseRepository<T> {
  findById(id: string): Promise<T | null>;
  findAll(): Promise<T[]>;
  exists(id: string): Promise<boolean>;
  count(): Promise<number>;
}

/**
 * Account repository interface
 */
export interface IAccountRepository extends BaseRepository<Account> {
  create(account: Account): Promise<Account>;
  update(id: string, updates: Partial<Account>): Promise<Account>;
  findByDirection(direction: 'debit' | 'credit'): Promise<Account[]>;
  updateBalance(id: string, newBalance: number, expectedVersion?: number): Promise<Account>;
}

/**
 * Transaction repository interface
 */
export interface ITransactionRepository extends BaseRepository<Transaction> {
  create(transaction: Transaction): Promise<Transaction>;
  findByAccountId(accountId: string): Promise<Transaction[]>;
  findByDateRange(startDate: Date, endDate: Date): Promise<Transaction[]>;
  findByIdempotencyKey(key: string): Promise<Transaction | null>;
}

/**
 * Unit of work pattern for transaction management
 */
export interface IUnitOfWork {
  accounts: IAccountRepository;
  transactions: ITransactionRepository;

  /**
   * Begin a database transaction
   */
  beginTransaction(): Promise<void>;

  /**
   * Commit the current transaction
   */
  commit(): Promise<void>;

  /**
   * Rollback the current transaction
   */
  rollback(): Promise<void>;

  /**
   * Execute a function within a transaction
   */
  executeInTransaction<T>(
    fn: (uow: IUnitOfWork) => Promise<T>
  ): Promise<T>;
}

/**
 * Database connection interface
 */
export interface IDatabaseConnection {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  isConnected(): boolean;
  executeQuery<T>(query: string, params?: any[]): Promise<T>;
}