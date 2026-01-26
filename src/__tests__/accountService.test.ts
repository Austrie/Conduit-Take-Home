/**
 * Tests for account service
 */

import { accountService } from '../services/accountService';
import { storage } from '../models/storage';
import { LedgerError } from '../types';

describe('AccountService', () => {
  beforeEach(() => {
    // Clear storage before each test
    storage.clear();
  });

  describe('createAccount', () => {
    it('should create a new account with default balance', () => {
      const account = accountService.createAccount({
        id: 'test-account-1',
        name: 'Test Account',
        direction: 'debit',
      });

      expect(account).toEqual(expect.objectContaining({
        id: 'test-account-1',
        name: 'Test Account',
        direction: 'debit',
        balance: 0,
        version: 1,
      }));
      expect(account.createdAt).toBeInstanceOf(Date);
      expect(account.updatedAt).toBeInstanceOf(Date);
    });

    it('should create a new account with initial balance', () => {
      const account = accountService.createAccount({
        id: 'test-account-2',
        name: 'Test Account 2',
        direction: 'credit',
        balance: 100,
      });

      expect(account).toEqual(expect.objectContaining({
        id: 'test-account-2',
        name: 'Test Account 2',
        direction: 'credit',
        balance: 100,
        version: 1,
      }));
      expect(account.createdAt).toBeInstanceOf(Date);
      expect(account.updatedAt).toBeInstanceOf(Date);
    });

    it('should generate an ID if not provided', () => {
      const account = accountService.createAccount({
        name: 'Auto ID Account',
        direction: 'debit',
      });

      expect(account.id).toBeDefined();
      expect(account.id.length).toBeGreaterThan(0);
    });

    it('should throw error for invalid direction', () => {
      expect(() => {
        accountService.createAccount({
          name: 'Invalid Account',
          direction: 'invalid' as any,
        });
      }).toThrow(LedgerError);
    });

    it('should throw error for negative initial balance', () => {
      expect(() => {
        accountService.createAccount({
          name: 'Negative Balance',
          direction: 'debit',
          balance: -100,
        });
      }).toThrow('Initial balance cannot be negative');
    });

    it('should throw error for duplicate account ID', () => {
      accountService.createAccount({
        id: 'duplicate-id',
        direction: 'debit',
      });

      expect(() => {
        accountService.createAccount({
          id: 'duplicate-id',
          direction: 'credit',
        });
      }).toThrow('Account with id duplicate-id already exists');
    });
  });

  describe('getAccount', () => {
    it('should retrieve an existing account', () => {
      const created = accountService.createAccount({
        id: 'get-test',
        name: 'Get Test Account',
        direction: 'debit',
        balance: 50,
      });

      const retrieved = accountService.getAccount('get-test');
      expect(retrieved).toEqual(created);
    });

    it('should throw error for non-existent account', () => {
      expect(() => {
        accountService.getAccount('non-existent');
      }).toThrow('Account with id non-existent not found');
    });
  });

  describe('updateBalance', () => {
    it('should increase account balance', () => {
      accountService.createAccount({
        id: 'balance-test',
        direction: 'debit',
        balance: 100,
      });

      const updated = accountService.updateBalance('balance-test', 50);
      expect(updated.balance).toBe(150);
    });

    it('should decrease account balance', () => {
      accountService.createAccount({
        id: 'balance-test-2',
        direction: 'credit',
        balance: 100,
      });

      const updated = accountService.updateBalance('balance-test-2', -30);
      expect(updated.balance).toBe(70);
    });

    it('should allow negative balances', () => {
      accountService.createAccount({
        id: 'negative-test',
        direction: 'debit',
        balance: 10,
      });

      const updated = accountService.updateBalance('negative-test', -50);
      expect(updated.balance).toBe(-40);
    });
  });

  describe('getAllAccounts', () => {
    it('should return all accounts', () => {
      accountService.createAccount({
        id: 'acc1',
        direction: 'debit',
      });

      accountService.createAccount({
        id: 'acc2',
        direction: 'credit',
      });

      const accounts = accountService.getAllAccounts();
      expect(accounts).toHaveLength(2);
      expect(accounts.map(a => a.id).sort()).toEqual(['acc1', 'acc2']);
    });

    it('should return empty array when no accounts exist', () => {
      const accounts = accountService.getAllAccounts();
      expect(accounts).toEqual([]);
    });
  });
});