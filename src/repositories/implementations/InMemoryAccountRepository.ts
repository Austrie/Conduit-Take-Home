/**
 * In-memory implementation of Account Repository
 * This can be replaced with a real database implementation in production
 */

import { Account, LedgerError } from '../../types';
import { IAccountRepository } from '../interfaces';

export class InMemoryAccountRepository implements IAccountRepository {
  private accounts: Map<string, Account>;
  private locks: Map<string, Promise<void>>;

  constructor() {
    this.accounts = new Map();
    this.locks = new Map();
  }

  async findById(id: string): Promise<Account | null> {
    return this.accounts.get(id) || null;
  }

  async findAll(): Promise<Account[]> {
    return Array.from(this.accounts.values());
  }

  async exists(id: string): Promise<boolean> {
    return this.accounts.has(id);
  }

  async count(): Promise<number> {
    return this.accounts.size;
  }

  async create(account: Account): Promise<Account> {
    if (await this.exists(account.id)) {
      throw new LedgerError(`Account with id ${account.id} already exists`, 409);
    }

    const accountWithMetadata = {
      ...account,
      version: 1,
      createdAt: account.createdAt || new Date(),
      updatedAt: account.updatedAt || new Date(),
    };

    this.accounts.set(account.id, accountWithMetadata);
    return { ...accountWithMetadata };
  }

  async update(id: string, updates: Partial<Account>): Promise<Account> {
    const account = await this.findById(id);
    if (!account) {
      throw new LedgerError(`Account with id ${id} not found`, 404);
    }

    const updatedAccount = {
      ...account,
      ...updates,
      version: account.version + 1,
      updatedAt: new Date(),
    };
    this.accounts.set(id, updatedAccount);
    return { ...updatedAccount };
  }

  async findByDirection(direction: 'debit' | 'credit'): Promise<Account[]> {
    return Array.from(this.accounts.values())
      .filter(account => account.direction === direction);
  }

  async updateBalance(id: string, newBalance: number, expectedVersion?: number): Promise<Account> {
    // Implement optimistic locking to handle concurrent updates
    const lockKey = `balance-${id}`;

    // Wait for any existing lock on this account
    const existingLock = this.locks.get(lockKey);
    if (existingLock) {
      await existingLock;
    }

    // Create new lock for this operation
    let resolveLock: () => void;
    const lock = new Promise<void>((resolve) => {
      resolveLock = resolve;
    });
    this.locks.set(lockKey, lock);

    try {
      const account = await this.findById(id);
      if (!account) {
        throw new LedgerError(`Account with id ${id} not found`, 404);
      }

      // Check version for optimistic locking
      if (expectedVersion !== undefined && account.version !== expectedVersion) {
        throw new LedgerError(
          `Concurrent update detected. Expected version ${expectedVersion}, found ${account.version}`,
          409
        );
      }

      const updatedAccount = {
        ...account,
        balance: newBalance,
        version: account.version + 1,
        updatedAt: new Date(),
      };
      this.accounts.set(id, updatedAccount);

      return { ...updatedAccount };
    } finally {
      // Release the lock
      resolveLock!();
      this.locks.delete(lockKey);
    }
  }

  /**
   * Clear all data (useful for testing)
   */
  async clear(): Promise<void> {
    this.accounts.clear();
    this.locks.clear();
  }
}