/**
 * Comprehensive integration tests to boost coverage
 */

import request from 'supertest';
import { createApp } from '../app';
import { Application } from 'express';
import { clearRateLimits } from '../middleware/rateLimiter';

describe('Comprehensive Integration Tests', () => {
  let app: Application;

  beforeAll(() => {
    app = createApp();
  });

  beforeEach(() => {
    clearRateLimits();
  });

  describe('Complete Transaction Flow', () => {
    const timestamp = Date.now();
    const debitAccId = `test-debit-${timestamp}`;
    const creditAccId = `test-credit-${timestamp}`;
    const txnId = `test-txn-${timestamp}`;

    it('should handle complete account and transaction lifecycle', async () => {
      // Create debit account
      const debitRes = await request(app)
        .post('/accounts')
        .send({
          id: debitAccId,
          name: 'Test Debit Account',
          direction: 'debit',
          balance: 10000
        });
      expect(debitRes.status).toBe(201);
      expect(debitRes.body.balance).toBe(10000);

      // Create credit account
      const creditRes = await request(app)
        .post('/accounts')
        .send({
          id: creditAccId,
          name: 'Test Credit Account',
          direction: 'credit',
          balance: 0
        });
      expect(creditRes.status).toBe(201);

      // Create transaction
      const txnRes = await request(app)
        .post('/transactions')
        .send({
          id: txnId,
          name: 'Test Transaction',
          entries: [
            {
              account_id: debitAccId,
              direction: 'debit',
              amount: 500
            },
            {
              account_id: creditAccId,
              direction: 'credit',
              amount: 500
            }
          ]
        });
      expect(txnRes.status).toBe(201);
      expect(txnRes.body.id).toBe(txnId);

      // Verify account balances updated
      const debitCheck = await request(app).get(`/accounts/${debitAccId}`);
      expect(debitCheck.body.balance).toBe(10500);

      const creditCheck = await request(app).get(`/accounts/${creditAccId}`);
      expect(creditCheck.body.balance).toBe(500);

      // Get transaction
      const txnCheck = await request(app).get(`/transactions/${txnId}`);
      expect(txnCheck.status).toBe(200);
      expect(txnCheck.body.id).toBe(txnId);

      // List all accounts
      const accountsList = await request(app).get('/accounts');
      expect(accountsList.status).toBe(200);
      expect(Array.isArray(accountsList.body)).toBe(true);

      // List all transactions
      const txnsList = await request(app).get('/transactions');
      expect(txnsList.status).toBe(200);
      expect(Array.isArray(txnsList.body)).toBe(true);
    });

    it('should handle multiple transactions correctly', async () => {
      // Create 5 transactions
      for (let i = 1; i <= 5; i++) {
        const res = await request(app)
          .post('/transactions')
          .send({
            name: `Transaction ${i}`,
            entries: [
              {
                account_id: debitAccId,
                direction: 'debit',
                amount: 100
              },
              {
                account_id: creditAccId,
                direction: 'credit',
                amount: 100
              }
            ]
          });
        expect(res.status).toBe(201);
      }

      // Check final balances
      const debitFinal = await request(app).get(`/accounts/${debitAccId}`);
      expect(debitFinal.body.balance).toBe(11000); // 10500 + 500

      const creditFinal = await request(app).get(`/accounts/${creditAccId}`);
      expect(creditFinal.body.balance).toBe(1000); // 500 + 500
    });
  });

  describe('Error Handling and Edge Cases', () => {
    it('should handle various account creation errors', async () => {
      // Missing direction
      const res1 = await request(app)
        .post('/accounts')
        .send({ name: 'No Direction' });
      expect(res1.status).toBe(400);

      // Invalid direction
      const res2 = await request(app)
        .post('/accounts')
        .send({ direction: 'invalid' });
      expect(res2.status).toBe(400);

      // Negative balance
      const res3 = await request(app)
        .post('/accounts')
        .send({ direction: 'debit', balance: -100 });
      expect(res3.status).toBe(400);

      // Duplicate ID
      const dupId = `dup-${Date.now()}`;
      await request(app)
        .post('/accounts')
        .send({ id: dupId, direction: 'debit' });

      const res4 = await request(app)
        .post('/accounts')
        .send({ id: dupId, direction: 'credit' });
      expect(res4.status).toBe(409);
    });

    it('should handle various transaction creation errors', async () => {
      const accId1 = `err-acc1-${Date.now()}`;
      const accId2 = `err-acc2-${Date.now()}`;

      // Create test accounts
      await request(app)
        .post('/accounts')
        .send({ id: accId1, direction: 'debit' });
      await request(app)
        .post('/accounts')
        .send({ id: accId2, direction: 'credit' });

      // Unbalanced transaction
      const res1 = await request(app)
        .post('/transactions')
        .send({
          entries: [
            { account_id: accId1, direction: 'debit', amount: 100 },
            { account_id: accId2, direction: 'credit', amount: 50 }
          ]
        });
      expect(res1.status).toBe(400);

      // Empty entries
      const res2 = await request(app)
        .post('/transactions')
        .send({ entries: [] });
      expect(res2.status).toBe(400);

      // Non-existent account
      const res3 = await request(app)
        .post('/transactions')
        .send({
          entries: [
            { account_id: 'non-existent', direction: 'debit', amount: 100 },
            { account_id: accId2, direction: 'credit', amount: 100 }
          ]
        });
      expect(res3.status).toBe(404);

      // Negative amount
      const res4 = await request(app)
        .post('/transactions')
        .send({
          entries: [
            { account_id: accId1, direction: 'debit', amount: -100 },
            { account_id: accId2, direction: 'credit', amount: 100 }
          ]
        });
      expect(res4.status).toBe(400);

      // Zero amount
      const res5 = await request(app)
        .post('/transactions')
        .send({
          entries: [
            { account_id: accId1, direction: 'debit', amount: 0 },
            { account_id: accId2, direction: 'credit', amount: 0 }
          ]
        });
      expect(res5.status).toBe(400);
    });

    it('should handle GET requests for non-existent resources', async () => {
      const res1 = await request(app).get('/accounts/non-existent-account');
      expect(res1.status).toBe(404);

      const res2 = await request(app).get('/transactions/non-existent-txn');
      expect(res2.status).toBe(404);
    });

    it('should handle invalid JSON', async () => {
      const res = await request(app)
        .post('/accounts')
        .set('Content-Type', 'application/json')
        .send('{ invalid json');
      expect(res.status).toBe(500);
    });
  });

  describe('Data Format Handling', () => {
    it('should handle floating point amounts', async () => {
      const accId1 = `float1-${Date.now()}`;
      const accId2 = `float2-${Date.now()}`;

      await request(app)
        .post('/accounts')
        .send({ id: accId1, direction: 'debit', balance: 999.99 });

      await request(app)
        .post('/accounts')
        .send({ id: accId2, direction: 'credit' });

      const res = await request(app)
        .post('/transactions')
        .send({
          entries: [
            { account_id: accId1, direction: 'debit', amount: 123.45 },
            { account_id: accId2, direction: 'credit', amount: 123.45 }
          ]
        });
      expect(res.status).toBe(201);

      // Check balances
      const acc1 = await request(app).get(`/accounts/${accId1}`);
      expect(acc1.body.balance).toBe(1123.44); // 999.99 + 123.45

      const acc2 = await request(app).get(`/accounts/${accId2}`);
      expect(acc2.body.balance).toBe(123.45);
    });

    it('should handle various ID formats', async () => {
      const ids = [
        'simple-id',
        'id_with_underscore',
        'id-with-dash',
        'id123numeric',
        '550e8400-e29b-41d4-a716-446655440000' // UUID
      ];

      for (const id of ids) {
        const res = await request(app)
          .post('/accounts')
          .send({ id, direction: 'debit' });
        expect(res.status).toBe(201);
        expect(res.body.id).toBe(id);
      }
    });
  });

  describe('Bulk Operations', () => {
    it('should handle creating many accounts', async () => {
      const accounts = [];
      for (let i = 0; i < 20; i++) {
        const res = await request(app)
          .post('/accounts')
          .send({
            name: `Bulk Account ${i}`,
            direction: i % 2 === 0 ? 'debit' : 'credit',
            balance: i * 100
          });
        expect(res.status).toBe(201);
        accounts.push(res.body);
      }

      // Verify all accounts exist
      const list = await request(app).get('/accounts');
      expect(list.body.length).toBeGreaterThanOrEqual(20);
    });

    it('should handle complex multi-entry transaction', async () => {
      // Create 4 accounts
      const accs = [];
      for (let i = 0; i < 4; i++) {
        const res = await request(app)
          .post('/accounts')
          .send({
            id: `multi-${Date.now()}-${i}`,
            direction: i % 2 === 0 ? 'debit' : 'credit',
            balance: 1000
          });
        accs.push(res.body);
      }

      // Create transaction with 4 entries
      const res = await request(app)
        .post('/transactions')
        .send({
          name: 'Complex Transaction',
          entries: [
            { account_id: accs[0].id, direction: 'debit', amount: 150 },
            { account_id: accs[1].id, direction: 'credit', amount: 50 },
            { account_id: accs[2].id, direction: 'debit', amount: 50 },
            { account_id: accs[3].id, direction: 'credit', amount: 150 }
          ]
        });
      expect(res.status).toBe(201);
      expect(res.body.entries.length).toBe(4);
    });
  });

  describe('Health and Monitoring', () => {
    it('should provide health status', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('healthy');
      expect(res.body.uptime).toBeDefined();
      expect(res.body.database).toBeDefined();
    });

    it('should provide liveness check', async () => {
      const res = await request(app).get('/health/live');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('alive');
    });

    it('should provide readiness check', async () => {
      const res = await request(app).get('/health/ready');
      expect(res.status).toBe(200);
      expect(res.body.status).toBeDefined();
    });
  });
});