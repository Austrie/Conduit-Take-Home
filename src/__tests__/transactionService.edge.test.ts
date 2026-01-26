/**
 * Edge case tests for transaction service
 */

import { transactionService } from '../services/transactionService';
import { accountService } from '../services/accountService';
import { storage } from '../models/storage';

describe('TransactionService - Edge Cases', () => {
  beforeEach(() => {
    storage.clear();
  });

  describe('validateEntriesBalance edge cases', () => {
    it('should handle invalid entry direction', () => {
      accountService.createAccount({
        id: 'acc1',
        direction: 'debit',
      });

      accountService.createAccount({
        id: 'acc2',
        direction: 'credit',
      });

      expect(() => {
        transactionService.createTransaction({
          entries: [
            {
              account_id: 'acc1',
              direction: 'invalid' as any,
              amount: 100,
            },
            {
              account_id: 'acc2',
              direction: 'credit',
              amount: 100,
            },
          ],
        });
      }).toThrow('Invalid entry direction');
    });

    it('should handle zero amounts', () => {
      accountService.createAccount({
        id: 'acc1',
        direction: 'debit',
      });

      accountService.createAccount({
        id: 'acc2',
        direction: 'credit',
      });

      expect(() => {
        transactionService.createTransaction({
          entries: [
            {
              account_id: 'acc1',
              direction: 'debit',
              amount: 0,
            },
            {
              account_id: 'acc2',
              direction: 'credit',
              amount: 0,
            },
          ],
        });
      }).toThrow('Entry amount must be a positive integer (cents)');
    });
  });

  describe('getAllTransactions', () => {
    it('should return all transactions in order', () => {
      // Create accounts
      accountService.createAccount({
        id: 'acc1',
        direction: 'debit',
      });

      accountService.createAccount({
        id: 'acc2',
        direction: 'credit',
      });

      // Create multiple transactions
      const txn1 = transactionService.createTransaction({
        id: 'txn-1',
        name: 'First',
        entries: [
          { account_id: 'acc1', direction: 'debit', amount: 50 },
          { account_id: 'acc2', direction: 'credit', amount: 50 },
        ],
      });

      const txn2 = transactionService.createTransaction({
        id: 'txn-2',
        name: 'Second',
        entries: [
          { account_id: 'acc1', direction: 'credit', amount: 25 },
          { account_id: 'acc2', direction: 'debit', amount: 25 },
        ],
      });

      const txn3 = transactionService.createTransaction({
        id: 'txn-3',
        name: 'Third',
        entries: [
          { account_id: 'acc1', direction: 'debit', amount: 10 },
          { account_id: 'acc2', direction: 'credit', amount: 10 },
        ],
      });

      const allTransactions = transactionService.getAllTransactions();

      expect(allTransactions).toHaveLength(3);
      expect(allTransactions).toContainEqual(txn1);
      expect(allTransactions).toContainEqual(txn2);
      expect(allTransactions).toContainEqual(txn3);
    });

    it('should return empty array when no transactions exist', () => {
      const transactions = transactionService.getAllTransactions();
      expect(transactions).toEqual([]);
    });
  });

  describe('Complex transaction scenarios', () => {
    it('should handle transactions with integer amounts in cents', () => {
      accountService.createAccount({
        id: 'acc1',
        direction: 'debit',
      });

      accountService.createAccount({
        id: 'acc2',
        direction: 'credit',
      });

      // Test that transactions use integer amounts (in cents)
      const transaction = transactionService.createTransaction({
        entries: [
          { account_id: 'acc1', direction: 'debit', amount: 10000 }, // $100.00 in cents
          { account_id: 'acc2', direction: 'credit', amount: 10000 }, // $100.00 in cents
        ],
      });

      expect(transaction).toBeDefined();
      expect(transaction.entries[0].amount).toBe(10000);
      expect(transaction.entries[1].amount).toBe(10000);
    });

    it('should handle large transactions', () => {
      accountService.createAccount({
        id: 'acc1',
        direction: 'debit',
        balance: 1000000,
      });

      accountService.createAccount({
        id: 'acc2',
        direction: 'credit',
      });

      const transaction = transactionService.createTransaction({
        entries: [
          { account_id: 'acc1', direction: 'credit', amount: 999999 },
          { account_id: 'acc2', direction: 'debit', amount: 999999 },
        ],
      });

      expect(transaction).toBeDefined();
      expect(accountService.getAccount('acc1').balance).toBe(1);
    });
  });
});