/**
 * Tests to boost coverage for critical modules
 */

import { Request, Response } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { corsMiddleware } from '../middleware/cors';
import { rateLimiters, clearRateLimits } from '../middleware/rateLimiter';
import { config } from '../config';
import { InMemoryAccountRepository } from '../repositories/implementations/InMemoryAccountRepository';
import { InMemoryTransactionRepository } from '../repositories/implementations/InMemoryTransactionRepository';
import { InMemoryUnitOfWork } from '../repositories/implementations/InMemoryUnitOfWork';
import { accountServiceV2 } from '../services/accountServiceV2';
import { LedgerError } from '../types';

describe('Coverage Boost Tests', () => {

  describe('asyncHandler', () => {
    it('should handle async function', async () => {
      const mockReq = {} as Request;
      const mockRes = {} as Response;
      const mockNext = jest.fn();

      const asyncFn = jest.fn().mockResolvedValue(undefined);
      const wrapped = asyncHandler(asyncFn);

      await wrapped(mockReq, mockRes, mockNext);

      expect(asyncFn).toHaveBeenCalledWith(mockReq, mockRes, mockNext);
    });

    it('should catch errors', async () => {
      const mockReq = {} as Request;
      const mockRes = {} as Response;
      const mockNext = jest.fn();

      const error = new Error('Test error');
      const asyncFn = jest.fn().mockRejectedValue(error);
      const wrapped = asyncHandler(asyncFn);

      await wrapped(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledWith(error);
    });
  });

  describe('CORS middleware', () => {
    it('should create cors middleware', () => {
      const middleware = corsMiddleware();
      expect(middleware).toBeDefined();
      expect(typeof middleware).toBe('function');
    });
  });

  describe('Rate Limiters', () => {
    beforeEach(() => {
      clearRateLimits();
    });

    it('should have account creation rate limiter', () => {
      expect(rateLimiters.accountCreation).toBeDefined();
    });

    it('should have transaction creation rate limiter', () => {
      expect(rateLimiters.transactionCreation).toBeDefined();
    });

    it('should have read operations rate limiter', () => {
      expect(rateLimiters.readOperations).toBeDefined();
    });
  });

  describe('Config', () => {
    it('should have basic config properties', () => {
      expect(config.env).toBeDefined();
      expect(config.server.port).toBeDefined();
      expect(config.isDevelopment).toBeDefined();
      expect(config.isProduction).toBeDefined();
      expect(config.isTest).toBe(true); // We're in test environment
    });

    it('should have feature flags', () => {
      expect(config.features).toBeDefined();
      expect(typeof config.features.swaggerUI).toBe('boolean');
    });

    it('should have security config', () => {
      expect(config.security).toBeDefined();
      expect(config.security.cors).toBeDefined();
      expect(config.security.cors.enabled).toBe(true);
    });
  });

  describe('InMemoryAccountRepository - Basic', () => {
    let repo: InMemoryAccountRepository;

    beforeEach(() => {
      repo = new InMemoryAccountRepository();
    });

    it('should find account by id', async () => {
      const result = await repo.findById('non-existent');
      expect(result).toBeNull();
    });

    it('should return all accounts', async () => {
      const accounts = await repo.findAll();
      expect(accounts).toEqual([]);
    });

    it('should check if account exists', async () => {
      const exists = await repo.exists('test-id');
      expect(exists).toBe(false);
    });

    it('should count accounts', async () => {
      const count = await repo.count();
      expect(count).toBe(0);
    });

    it('should find accounts by direction', async () => {
      const debits = await repo.findByDirection('debit');
      expect(debits).toEqual([]);
    });
  });

  describe('InMemoryTransactionRepository - Basic', () => {
    let repo: InMemoryTransactionRepository;

    beforeEach(() => {
      repo = new InMemoryTransactionRepository();
    });

    it('should find transaction by id', async () => {
      const result = await repo.findById('non-existent');
      expect(result).toBeNull();
    });

    it('should return all transactions', async () => {
      const transactions = await repo.findAll();
      expect(transactions).toEqual([]);
    });

    it('should check if transaction exists', async () => {
      const exists = await repo.exists('test-id');
      expect(exists).toBe(false);
    });

    it('should count transactions', async () => {
      const count = await repo.count();
      expect(count).toBe(0);
    });

    it('should find by idempotency key', async () => {
      const result = await repo.findByIdempotencyKey('test-key');
      expect(result).toBeNull();
    });
  });

  describe('InMemoryUnitOfWork - Basic', () => {
    let uow: InMemoryUnitOfWork;
    let accountRepo: InMemoryAccountRepository;
    let transactionRepo: InMemoryTransactionRepository;

    beforeEach(() => {
      accountRepo = new InMemoryAccountRepository();
      transactionRepo = new InMemoryTransactionRepository();
      uow = new InMemoryUnitOfWork(accountRepo, transactionRepo);
    });

    it('should have accounts repository', () => {
      expect(uow.accounts).toBeDefined();
    });

    it('should have transactions repository', () => {
      expect(uow.transactions).toBeDefined();
    });

    it('should begin transaction', async () => {
      await uow.beginTransaction();
      // Should not throw
    });

    it('should commit transaction', async () => {
      await uow.beginTransaction();
      await uow.commit();
      // Should not throw
    });

    it('should rollback transaction', async () => {
      await uow.beginTransaction();
      await uow.rollback();
      // Should not throw
    });

    it('should execute in transaction successfully', async () => {
      const result = await uow.executeInTransaction(async () => {
        return 'success';
      });
      expect(result).toBe('success');
    });

    it('should rollback on error in transaction', async () => {
      const error = new Error('Test error');
      await expect(uow.executeInTransaction(async () => {
        throw error;
      })).rejects.toThrow(error);
    });
  });

  describe('AccountServiceV2 - Basic', () => {
    it('should create account', async () => {
      const account = await accountServiceV2.createAccount({
        direction: 'debit'
      });

      expect(account).toBeDefined();
      expect(account.direction).toBe('debit');
      expect(account.balance).toBe(0);
    });

    it('should get all accounts', async () => {
      const accounts = await accountServiceV2.getAllAccounts();
      expect(Array.isArray(accounts)).toBe(true);
    });

    it('should throw error for non-existent account', async () => {
      try {
        await accountServiceV2.getAccount('non-existent');
        fail('Should have thrown error');
      } catch (error: any) {
        expect(error).toBeInstanceOf(LedgerError);
        expect(error.statusCode).toBe(404);
      }
    });

    it('should update account balance', async () => {
      await accountServiceV2.createAccount({
        id: 'test-update',
        direction: 'credit'
      });

      const updated = await accountServiceV2.updateBalance('test-update', 100);

      expect(updated.balance).toBe(100);
      expect(updated.version).toBe(2);
    });

    it('should get account by id', async () => {
      await accountServiceV2.createAccount({
        id: 'debit-test',
        direction: 'debit'
      });

      const account = await accountServiceV2.getAccount('debit-test');
      expect(account.id).toBe('debit-test');
      expect(account.direction).toBe('debit');
    });
  });
});