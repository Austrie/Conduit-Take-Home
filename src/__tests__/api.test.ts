/**
 * API integration tests
 */

import request from 'supertest';
import { createApp } from '../app';
import { storage } from '../models/storage';
import { repositoryManager } from '../repositories/repositoryManager';
import { clearRateLimits } from '../middleware/rateLimiter';
import { Application } from 'express';

describe('API Endpoints', () => {
  let app: Application;

  beforeAll(() => {
    app = createApp();
  });

  beforeEach(async () => {
    storage.clear();
    await repositoryManager.clearAll();
    clearRateLimits();
  });

  describe('POST /accounts', () => {
    it('should create an account with all fields', async () => {
      const response = await request(app)
        .post('/accounts')
        .send({
          id: '71cde2aa-b9bc-496a-a6f1-34964d05e6fd',
          name: 'test3',
          direction: 'debit',
        });

      expect(response.status).toBe(201);
      expect(response.body).toEqual(expect.objectContaining({
        id: '71cde2aa-b9bc-496a-a6f1-34964d05e6fd',
        name: 'test3',
        direction: 'debit',
        balance: 0,
        version: 1,
      }));
      expect(response.body.createdAt).toBeDefined();
      expect(response.body.updatedAt).toBeDefined();
    });

    it('should create an account with generated ID', async () => {
      const response = await request(app)
        .post('/accounts')
        .send({
          name: 'Auto ID Account',
          direction: 'credit',
          balance: 100,
        });

      expect(response.status).toBe(201);
      expect(response.body.id).toBeDefined();
      expect(response.body.name).toBe('Auto ID Account');
      expect(response.body.direction).toBe('credit');
      expect(response.body.balance).toBe(100);
    });

    it('should return 400 for invalid direction', async () => {
      const response = await request(app)
        .post('/accounts')
        .send({
          name: 'Invalid',
          direction: 'invalid',
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Account must have a valid direction');
    });
  });

  describe('GET /accounts/:id', () => {
    it('should retrieve an existing account', async () => {
      // Create account first
      await request(app)
        .post('/accounts')
        .send({
          id: 'fa967ec9-5be2-4c26-a874-7eeeabfc6da8',
          name: 'Retrievable Account',
          direction: 'debit',
        });

      const response = await request(app)
        .get('/accounts/fa967ec9-5be2-4c26-a874-7eeeabfc6da8');

      expect(response.status).toBe(200);
      expect(response.body).toEqual(expect.objectContaining({
        id: 'fa967ec9-5be2-4c26-a874-7eeeabfc6da8',
        name: 'Retrievable Account',
        direction: 'debit',
        balance: 0,
        version: 1,
      }));
      expect(response.body.createdAt).toBeDefined();
      expect(response.body.updatedAt).toBeDefined();
    });

    it('should return 404 for non-existent account', async () => {
      const response = await request(app)
        .get('/accounts/non-existent-id');

      expect(response.status).toBe(404);
      expect(response.body.error).toContain('not found');
    });
  });

  describe('POST /transactions', () => {
    beforeEach(async () => {
      // Create test accounts
      await request(app)
        .post('/accounts')
        .send({
          id: 'fa967ec9-5be2-4c26-a874-7eeeabfc6da8',
          name: 'Account 1',
          direction: 'debit',
        });

      await request(app)
        .post('/accounts')
        .send({
          id: 'dbf17d00-8701-4c4e-9fc5-6ae33c324309',
          name: 'Account 2',
          direction: 'credit',
        });
    });

    it('should create a balanced transaction', async () => {
      const response = await request(app)
        .post('/transactions')
        .send({
          id: '3256dc3c-7b18-4a21-95c6-146747cf2971',
          name: 'test',
          entries: [
            {
              direction: 'debit',
              account_id: 'fa967ec9-5be2-4c26-a874-7eeeabfc6da8',
              amount: 100,
            },
            {
              direction: 'credit',
              account_id: 'dbf17d00-8701-4c4e-9fc5-6ae33c324309',
              amount: 100,
            },
          ],
        });

      expect(response.status).toBe(201);
      expect(response.body.id).toBe('3256dc3c-7b18-4a21-95c6-146747cf2971');
      expect(response.body.name).toBe('test');
      expect(response.body.entries).toHaveLength(2);
      expect(response.body.entries[0].account_id).toBe('fa967ec9-5be2-4c26-a874-7eeeabfc6da8');
      // Amount is sent as 100 dollars, gets converted to 10000 cents internally,
      // then should be converted back to 100 dollars in response
      expect(response.body.entries[0].amount).toBe(100);
      expect(response.body.entries[0].direction).toBe('debit');
      expect(response.body.entries[0].id).toBeDefined();
    });

    it('should update account balances correctly', async () => {
      await request(app)
        .post('/transactions')
        .send({
          entries: [
            {
              direction: 'debit',
              account_id: 'fa967ec9-5be2-4c26-a874-7eeeabfc6da8',
              amount: 100,
            },
            {
              direction: 'credit',
              account_id: 'dbf17d00-8701-4c4e-9fc5-6ae33c324309',
              amount: 100,
            },
          ],
        });

      // Check account balances
      const acc1 = await request(app).get('/accounts/fa967ec9-5be2-4c26-a874-7eeeabfc6da8');
      const acc2 = await request(app).get('/accounts/dbf17d00-8701-4c4e-9fc5-6ae33c324309');

      // Account 1 is debit, debit entry increases balance
      expect(acc1.body.balance).toBe(100);
      // Account 2 is credit, credit entry increases balance
      expect(acc2.body.balance).toBe(100);
    });

    it('should reject unbalanced transaction', async () => {
      const response = await request(app)
        .post('/transactions')
        .send({
          entries: [
            {
              direction: 'debit',
              account_id: 'fa967ec9-5be2-4c26-a874-7eeeabfc6da8',
              amount: 100,
            },
            {
              direction: 'credit',
              account_id: 'dbf17d00-8701-4c4e-9fc5-6ae33c324309',
              amount: 50,
            },
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('do not balance');
    });

    it('should reject transaction with non-existent account', async () => {
      const response = await request(app)
        .post('/transactions')
        .send({
          entries: [
            {
              direction: 'debit',
              account_id: 'non-existent',
              amount: 100,
            },
            {
              direction: 'credit',
              account_id: 'dbf17d00-8701-4c4e-9fc5-6ae33c324309',
              amount: 100,
            },
          ],
        });

      expect(response.status).toBe(404);
      expect(response.body.error).toContain('not found');
    });
  });

  describe('Health Check', () => {
    it('should return health status', async () => {
      const response = await request(app).get('/health');

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('healthy');
      expect(response.body.timestamp).toBeDefined();
    });
  });

  describe('404 Handler', () => {
    it('should return 404 for unknown endpoints', async () => {
      const response = await request(app).get('/unknown-endpoint');

      expect(response.status).toBe(404);
      expect(response.body.error).toBe('Endpoint not found');
    });
  });
});