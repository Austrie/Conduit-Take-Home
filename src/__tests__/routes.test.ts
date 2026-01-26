/**
 * Tests for route handlers - additional coverage
 */

import request from 'supertest';
import { createApp } from '../app';
import { storage } from '../models/storage';
import { repositoryManager } from '../repositories/repositoryManager';
import { clearRateLimits } from '../middleware/rateLimiter';
import { Application } from 'express';

describe('Route Handlers - Additional Coverage', () => {
  let app: Application;

  beforeAll(() => {
    app = createApp();
  });

  beforeEach(async () => {
    storage.clear();
    await repositoryManager.clearAll();
    clearRateLimits();
  });

  describe('GET /accounts - List all accounts', () => {
    it('should return empty array when no accounts exist', async () => {
      const response = await request(app).get('/accounts');

      expect(response.status).toBe(200);
      expect(response.body).toEqual([]);
    });

    it('should return all accounts', async () => {
      // Create some accounts
      await request(app)
        .post('/accounts')
        .send({
          id: 'acc1',
          name: 'Account 1',
          direction: 'debit',
        });

      await request(app)
        .post('/accounts')
        .send({
          id: 'acc2',
          name: 'Account 2',
          direction: 'credit',
          balance: 100,
        });

      const response = await request(app).get('/accounts');

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(2);
      expect(response.body.find((a: any) => a.id === 'acc1')).toBeDefined();
      expect(response.body.find((a: any) => a.id === 'acc2')).toBeDefined();
    });

    it('should handle errors in getAllAccounts', async () => {
      // Import the V2 service to mock it
      const { accountServiceV2 } = require('../services/accountServiceV2');

      // Mock accountServiceV2.getAllAccounts to throw an error
      const originalGetAllAccounts = accountServiceV2.getAllAccounts;
      accountServiceV2.getAllAccounts = jest.fn().mockRejectedValue(new Error('Database error'));

      const response = await request(app).get('/accounts');

      expect(response.status).toBe(500);
      expect(response.body.error).toBe('Database error');

      // Restore original method
      accountServiceV2.getAllAccounts = originalGetAllAccounts;
    });
  });

  describe('GET /transactions/:id', () => {
    it('should retrieve an existing transaction', async () => {
      // Create accounts first
      await request(app)
        .post('/accounts')
        .send({
          id: 'acc1',
          direction: 'debit',
        });

      await request(app)
        .post('/accounts')
        .send({
          id: 'acc2',
          direction: 'credit',
        });

      // Create a transaction
      const txnResponse = await request(app)
        .post('/transactions')
        .send({
          id: 'txn-test-123',
          name: 'Test Transaction',
          entries: [
            {
              account_id: 'acc1',
              direction: 'debit',
              amount: 50,
            },
            {
              account_id: 'acc2',
              direction: 'credit',
              amount: 50,
            },
          ],
        });

      expect(txnResponse.status).toBe(201);

      // Retrieve the transaction
      const response = await request(app).get('/transactions/txn-test-123');

      expect(response.status).toBe(200);
      expect(response.body.id).toBe('txn-test-123');
      expect(response.body.name).toBe('Test Transaction');
    });

    it('should return 404 for non-existent transaction', async () => {
      const response = await request(app).get('/transactions/non-existent');

      expect(response.status).toBe(404);
      expect(response.body.error).toContain('not found');
    });

    it('should handle errors in getTransaction', async () => {
      // Import the V2 service to mock it
      const { transactionServiceV2 } = require('../services/transactionServiceV2');

      // Mock transactionServiceV2.getTransaction to throw an unexpected error
      const originalGetTransaction = transactionServiceV2.getTransaction;
      transactionServiceV2.getTransaction = jest.fn().mockRejectedValue(new Error('Unexpected error'));

      const response = await request(app).get('/transactions/any-id');

      expect(response.status).toBe(500);
      expect(response.body.error).toBe('Unexpected error');

      // Restore original method
      transactionServiceV2.getTransaction = originalGetTransaction;
    });
  });

  describe('GET /transactions - List all transactions', () => {
    it('should return empty array when no transactions exist', async () => {
      const response = await request(app).get('/transactions');

      expect(response.status).toBe(200);
      expect(response.body).toEqual([]);
    });

    it('should return all transactions', async () => {
      // Create accounts
      const acc1Response = await request(app)
        .post('/accounts')
        .send({
          id: 'acc1',
          direction: 'debit',
        });
      expect(acc1Response.status).toBe(201);

      const acc2Response = await request(app)
        .post('/accounts')
        .send({
          id: 'acc2',
          direction: 'credit',
        });
      expect(acc2Response.status).toBe(201);

      // Create transactions
      const txn1Response = await request(app)
        .post('/transactions')
        .send({
          id: 'txn1',
          entries: [
            { account_id: 'acc1', direction: 'debit', amount: 100 },
            { account_id: 'acc2', direction: 'credit', amount: 100 },
          ],
        });
      expect(txn1Response.status).toBe(201);

      const txn2Response = await request(app)
        .post('/transactions')
        .send({
          id: 'txn2',
          entries: [
            { account_id: 'acc1', direction: 'credit', amount: 50 },
            { account_id: 'acc2', direction: 'debit', amount: 50 },
          ],
        });
      expect(txn2Response.status).toBe(201);

      const response = await request(app).get('/transactions');

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(2);
      expect(response.body.find((t: any) => t.id === 'txn1')).toBeDefined();
      expect(response.body.find((t: any) => t.id === 'txn2')).toBeDefined();
    });

    it('should handle errors in getAllTransactions', async () => {
      // Import the V2 service to mock it
      const { transactionServiceV2 } = require('../services/transactionServiceV2');

      // Mock transactionServiceV2.getAllTransactions to throw an error
      const originalGetAllTransactions = transactionServiceV2.getAllTransactions;
      transactionServiceV2.getAllTransactions = jest.fn().mockRejectedValue(new Error('Database connection lost'));

      const response = await request(app).get('/transactions');

      expect(response.status).toBe(500);
      expect(response.body.error).toBe('Database connection lost');

      // Restore original method
      transactionServiceV2.getAllTransactions = originalGetAllTransactions;
    });
  });
});