/**
 * Dependency Injection Container
 * Centralizes service initialization and dependency management
 */

import { InMemoryAccountRepository } from '../repositories/implementations/InMemoryAccountRepository';
import { InMemoryTransactionRepository } from '../repositories/implementations/InMemoryTransactionRepository';
import { InMemoryUnitOfWork } from '../repositories/implementations/InMemoryUnitOfWork';
import { IAccountRepository, ITransactionRepository, IUnitOfWork } from '../repositories/interfaces';
import { auditService, AuditService } from '../services/auditService';
import { config } from '../config';

/**
 * Service container interface
 */
export interface IServiceContainer {
  // Repositories
  accountRepository: IAccountRepository;
  transactionRepository: ITransactionRepository;
  unitOfWork: IUnitOfWork;

  // Services
  auditService: AuditService;

  // Configuration
  config: typeof config;

  // Helper methods
  reset(): Promise<void>;
  isHealthy(): Promise<boolean>;
}

/**
 * Container factory types for different environments
 */
export type ContainerFactory = () => IServiceContainer;

/**
 * Development container factory
 */
const createDevelopmentContainer = (): IServiceContainer => {
  // Create repositories
  const accountRepo = new InMemoryAccountRepository();
  const transactionRepo = new InMemoryTransactionRepository();
  const unitOfWork = new InMemoryUnitOfWork(accountRepo, transactionRepo);

  return {
    accountRepository: accountRepo,
    transactionRepository: transactionRepo,
    unitOfWork,
    auditService,
    config,

    async reset() {
      await accountRepo.clear();
      await transactionRepo.clear();
    },

    async isHealthy() {
      // Check if all services are operational
      try {
        await accountRepo.count();
        await transactionRepo.count();
        return true;
      } catch {
        return false;
      }
    },
  };
};

/**
 * Test container factory (for unit tests)
 */
const createTestContainer = (): IServiceContainer => {
  // Create fresh instances for each test
  const accountRepo = new InMemoryAccountRepository();
  const transactionRepo = new InMemoryTransactionRepository();
  const unitOfWork = new InMemoryUnitOfWork(accountRepo, transactionRepo);

  return {
    accountRepository: accountRepo,
    transactionRepository: transactionRepo,
    unitOfWork,
    auditService: AuditService.getInstance(),
    config: {
      ...config,
      isTest: true,
      isDevelopment: false,
      isProduction: false,
    },

    async reset() {
      await accountRepo.clear();
      await transactionRepo.clear();
    },

    async isHealthy() {
      return true;
    },
  };
};

/**
 * Production container factory
 */
const createProductionContainer = (): IServiceContainer => {
  // In production, this would:
  // 1. Connect to real databases
  // 2. Initialize connection pools
  // 3. Set up monitoring
  // 4. Configure caching layers

  // For now, using in-memory with warnings
  console.warn('WARNING: Using in-memory storage in production mode');

  const accountRepo = new InMemoryAccountRepository();
  const transactionRepo = new InMemoryTransactionRepository();
  const unitOfWork = new InMemoryUnitOfWork(accountRepo, transactionRepo);

  return {
    accountRepository: accountRepo,
    transactionRepository: transactionRepo,
    unitOfWork,
    auditService,
    config,

    async reset() {
      throw new Error('Cannot reset production container');
    },

    async isHealthy() {
      // Check database connections, cache, etc.
      try {
        const accountCount = await accountRepo.count();
        const transactionCount = await transactionRepo.count();

        return true;
      } catch (error) {
        console.error('Health check failed:', error);
        return false;
      }
    },
  };
};

/**
 * Container singleton
 */
let containerInstance: IServiceContainer | null = null;

/**
 * Initialize container based on environment
 */
export const initializeContainer = (): IServiceContainer => {
  if (containerInstance) {
    return containerInstance;
  }

  let factory: ContainerFactory;

  switch (config.env) {
    case 'test':
      factory = createTestContainer;
      break;
    case 'production':
      factory = createProductionContainer;
      break;
    case 'development':
    default:
      factory = createDevelopmentContainer;
      break;
  }

  containerInstance = factory();

  // Log initialization
  console.log(`Container initialized for ${config.env} environment`);

  return containerInstance;
};

/**
 * Get container instance
 */
export const getContainer = (): IServiceContainer => {
  if (!containerInstance) {
    return initializeContainer();
  }
  return containerInstance;
};

/**
 * Reset container (for testing)
 */
export const resetContainer = async (): Promise<void> => {
  if (containerInstance) {
    await containerInstance.reset();
  }
};

/**
 * Destroy container
 */
export const destroyContainer = (): void => {
  containerInstance = null;
};

// Export typed container
export const container = getContainer();