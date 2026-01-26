/**
 * Repository Manager - Provides singleton instances of repositories
 * Ensures all services use the same data store
 */

import { IAccountRepository, ITransactionRepository, IUnitOfWork } from './interfaces';
import { InMemoryAccountRepository } from './implementations/InMemoryAccountRepository';
import { InMemoryTransactionRepository } from './implementations/InMemoryTransactionRepository';
import { InMemoryUnitOfWork } from './implementations/InMemoryUnitOfWork';

class RepositoryManager {
  private static instance: RepositoryManager;
  private accountRepository: IAccountRepository;
  private transactionRepository: ITransactionRepository;

  private constructor() {
    // Initialize repositories once
    this.accountRepository = new InMemoryAccountRepository();
    this.transactionRepository = new InMemoryTransactionRepository();
  }

  static getInstance(): RepositoryManager {
    if (!RepositoryManager.instance) {
      RepositoryManager.instance = new RepositoryManager();
    }
    return RepositoryManager.instance;
  }

  getAccountRepository(): IAccountRepository {
    return this.accountRepository;
  }

  getTransactionRepository(): ITransactionRepository {
    return this.transactionRepository;
  }

  /**
   * Create a new Unit of Work instance
   * Each UoW gets its own instance but uses the shared repositories
   */
  createUnitOfWork(): IUnitOfWork {
    return new InMemoryUnitOfWork(
      this.accountRepository as InMemoryAccountRepository,
      this.transactionRepository as InMemoryTransactionRepository
    );
  }

  /**
   * Clear all data (useful for testing)
   */
  async clearAll(): Promise<void> {
    // Clear all repository data
    if ('clear' in this.accountRepository) {
      (this.accountRepository as any).clear();
    }
    if ('clear' in this.transactionRepository) {
      (this.transactionRepository as any).clear();
    }
  }
}

export const repositoryManager = RepositoryManager.getInstance();