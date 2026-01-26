/**
 * Tests for route handlers - additional coverage
 */

import request from 'supertest';
import { createApp } from '../app';
import { storage } from '../models/storage';
import { Application } from 'express';

describe('Route Handlers - Additional Coverage', () => {
  let app: Application;

  beforeAll(() => {
    app = createApp();
  });

  beforeEach(() => {
    storage.clear();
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
      // Mock storage.getAllAccounts to throw an error
      const originalGetAllAccounts = storage.getAllAccounts;
      storage.getAllAccounts = jest.fn().mockImplementation(() => {
        throw new Error('Database error');
      });

      const response = await request(app).get('/accounts');

      expect(response.status).toBe(500);
      expect(response.body.error).toBe('Database error');

      // Restore original method
      storage.getAllAccounts = originalGetAllAccounts;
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
      // Mock transactionService to throw an unexpected error
      const originalGetTransaction = storage.getTransaction;
      storage.getTransaction = jest.fn().mockImplementation(() => {
        throw new Error('Unexpected error');
      });

      const response = await request(app).get('/transactions/any-id');

      expect(response.status).toBe(500);
      expect(response.body.error).toBe('Unexpected error');

      // Restore original method
      storage.getTransaction = originalGetTransaction;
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

      // Create transactions
      await request(app)
        .post('/transactions')
        .send({
          id: 'txn1',
          entries: [
            { account_id: 'acc1', direction: 'debit', amount: 100 },
            { account_id: 'acc2', direction: 'credit', amount: 100 },
          ],
        });

      await request(app)
        .post('/transactions')
        .send({
          id: 'txn2',
          entries: [
            { account_id: 'acc1', direction: 'credit', amount: 50 },
            { account_id: 'acc2', direction: 'debit', amount: 50 },
          ],
        });

      const response = await request(app).get('/transactions');

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(2);
      expect(response.body.find((t: any) => t.id === 'txn1')).toBeDefined();
      expect(response.body.find((t: any) => t.id === 'txn2')).toBeDefined();
    });

    it('should handle errors in getAllTransactions', async () => {
      // Mock storage.getAllTransactions to throw an error
      const originalGetAllTransactions = storage.getAllTransactions;
      storage.getAllTransactions = jest.fn().mockImplementation(() => {
        throw new Error('Database connection lost');
      });

      const response = await request(app).get('/transactions');

      expect(response.status).toBe(500);
      expect(response.body.error).toBe('Database connection lost');

      // Restore original method
      storage.getAllTransactions = originalGetAllTransactions;
    });
  });
});