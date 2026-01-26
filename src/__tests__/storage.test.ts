/**
 * Tests for storage layer
 */

import { Storage } from '../models/storage';
import { LedgerError } from '../types';

describe('Storage', () => {
  let storage: Storage;

  beforeEach(() => {
    storage = new Storage();
  });

  describe('updateAccount', () => {
    it('should update an existing account', () => {
      const account = {
        id: 'test-1',
        name: 'Test Account',
        direction: 'debit' as const,
        balance: 100,
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      storage.createAccount(account);

      const updated = storage.updateAccount('test-1', {
        balance: 200,
        name: 'Updated Account',
      });

      expect(updated.balance).toBe(200);
      expect(updated.name).toBe('Updated Account');
      expect(updated.direction).toBe('debit');
    });

    it('should throw error when updating non-existent account', () => {
      expect(() => {
        storage.updateAccount('non-existent', { balance: 100 });
      }).toThrow(new LedgerError('Account with id non-existent not found', 404));
    });
  });

  describe('getTransaction', () => {
    it('should return undefined for non-existent transaction', () => {
      const result = storage.getTransaction('non-existent');
      expect(result).toBeUndefined();
    });

    it('should retrieve an existing transaction', () => {
      const transaction = {
        id: 'txn-1',
        name: 'Test Transaction',
        entries: [],
        created_at: new Date(),
      };

      storage.createTransaction(transaction);
      const retrieved = storage.getTransaction('txn-1');

      expect(retrieved).toEqual(transaction);
    });
  });

  describe('getAllTransactions', () => {
    it('should return all transactions', () => {
      const txn1 = {
        id: 'txn-1',
        name: 'Transaction 1',
        entries: [],
        created_at: new Date(),
      };

      const txn2 = {
        id: 'txn-2',
        name: 'Transaction 2',
        entries: [],
        created_at: new Date(),
      };

      storage.createTransaction(txn1);
      storage.createTransaction(txn2);

      const transactions = storage.getAllTransactions();
      expect(transactions).toHaveLength(2);
      expect(transactions).toContainEqual(txn1);
      expect(transactions).toContainEqual(txn2);
    });

    it('should return empty array when no transactions exist', () => {
      const transactions = storage.getAllTransactions();
      expect(transactions).toEqual([]);
    });
  });

  describe('clear', () => {
    it('should clear all accounts and transactions', () => {
      storage.createAccount({
        id: 'acc-1',
        direction: 'debit',
        balance: 0,
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      storage.createTransaction({
        id: 'txn-1',
        entries: [],
        created_at: new Date(),
      });

      expect(storage.getAllAccounts()).toHaveLength(1);
      expect(storage.getAllTransactions()).toHaveLength(1);

      storage.clear();

      expect(storage.getAllAccounts()).toHaveLength(0);
      expect(storage.getAllTransactions()).toHaveLength(0);
    });
  });

  describe('getStats', () => {
    it('should return correct statistics', () => {
      expect(storage.getStats()).toEqual({
        accountsCount: 0,
        transactionsCount: 0,
      });

      storage.createAccount({
        id: 'acc-1',
        direction: 'debit',
        balance: 0,
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      storage.createAccount({
        id: 'acc-2',
        direction: 'credit',
        balance: 0,
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      storage.createTransaction({
        id: 'txn-1',
        entries: [],
        created_at: new Date(),
      });

      expect(storage.getStats()).toEqual({
        accountsCount: 2,
        transactionsCount: 1,
      });
    });
  });

  describe('edge cases', () => {
    it('should throw error for duplicate transaction ID', () => {
      const transaction = {
        id: 'duplicate-txn',
        entries: [],
        created_at: new Date(),
      };

      storage.createTransaction(transaction);

      expect(() => {
        storage.createTransaction(transaction);
      }).toThrow(new LedgerError('Transaction with id duplicate-txn already exists', 409));
    });
  });
});