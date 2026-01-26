/**
 * Tests for transaction service
 */

import { transactionService } from '../services/transactionService';
import { accountService } from '../services/accountService';
import { storage } from '../models/storage';

describe('TransactionService', () => {
  beforeEach(() => {
    // Clear storage before each test
    storage.clear();
  });

  describe('createTransaction', () => {
    it('should create a balanced transaction', () => {
      // Create accounts first
      accountService.createAccount({
        id: 'cash',
        name: 'Cash',
        direction: 'debit',
        balance: 1000,
      });

      accountService.createAccount({
        id: 'revenue',
        name: 'Revenue',
        direction: 'credit',
        balance: 0,
      });

      const transaction = transactionService.createTransaction({
        name: 'Cash Sale',
        entries: [
          {
            account_id: 'cash',
            direction: 'debit',
            amount: 100,
          },
          {
            account_id: 'revenue',
            direction: 'credit',
            amount: 100,
          },
        ],
      });

      expect(transaction.name).toBe('Cash Sale');
      expect(transaction.entries).toHaveLength(2);
      expect(transaction.created_at).toBeDefined();

      // Verify account balances were updated
      const cashAccount = accountService.getAccount('cash');
      const revenueAccount = accountService.getAccount('revenue');

      // Cash is debit account, debit entry increases balance
      expect(cashAccount.balance).toBe(1100);
      // Revenue is credit account, credit entry increases balance
      expect(revenueAccount.balance).toBe(100);
    });

    it('should handle transactions with opposite directions correctly', () => {
      accountService.createAccount({
        id: 'checking',
        name: 'Checking',
        direction: 'debit',
        balance: 500,
      });

      accountService.createAccount({
        id: 'loan',
        name: 'Loan',
        direction: 'credit',
        balance: 200,
      });

      transactionService.createTransaction({
        name: 'Loan Payment',
        entries: [
          {
            account_id: 'checking',
            direction: 'credit', // Opposite of account direction
            amount: 50,
          },
          {
            account_id: 'loan',
            direction: 'debit', // Opposite of account direction
            amount: 50,
          },
        ],
      });

      const checkingAccount = accountService.getAccount('checking');
      const loanAccount = accountService.getAccount('loan');

      // Checking is debit account, credit entry decreases balance
      expect(checkingAccount.balance).toBe(450);
      // Loan is credit account, debit entry decreases balance
      expect(loanAccount.balance).toBe(150);
    });

    it('should throw error for unbalanced transaction', () => {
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
              amount: 100,
            },
            {
              account_id: 'acc2',
              direction: 'credit',
              amount: 50, // Different amount - unbalanced
            },
          ],
        });
      }).toThrow('Transaction entries do not balance');
    });

    it('should throw error for empty entries', () => {
      expect(() => {
        transactionService.createTransaction({
          name: 'Empty Transaction',
          entries: [],
        });
      }).toThrow('Transaction must have at least one entry');
    });

    it('should throw error for non-existent account', () => {
      expect(() => {
        transactionService.createTransaction({
          entries: [
            {
              account_id: 'non-existent',
              direction: 'debit',
              amount: 100,
            },
            {
              account_id: 'also-non-existent',
              direction: 'credit',
              amount: 100,
            },
          ],
        });
      }).toThrow('Account with id non-existent not found');
    });

    it('should throw error for negative amounts', () => {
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
              amount: -100,
            },
            {
              account_id: 'acc2',
              direction: 'credit',
              amount: 100,
            },
          ],
        });
      }).toThrow('Entry amount must be a positive integer (cents)');
    });

    it('should allow multiple entries for the same account', () => {
      accountService.createAccount({
        id: 'bank',
        direction: 'debit',
        balance: 1000,
      });

      accountService.createAccount({
        id: 'expense1',
        direction: 'debit',
      });

      accountService.createAccount({
        id: 'expense2',
        direction: 'debit',
      });

      const transaction = transactionService.createTransaction({
        name: 'Pay Multiple Expenses',
        entries: [
          {
            account_id: 'bank',
            direction: 'credit',
            amount: 150,
          },
          {
            account_id: 'expense1',
            direction: 'debit',
            amount: 100,
          },
          {
            account_id: 'expense2',
            direction: 'debit',
            amount: 50,
          },
        ],
      });

      expect(transaction.entries).toHaveLength(3);

      const bankAccount = accountService.getAccount('bank');
      expect(bankAccount.balance).toBe(850);
    });

    it('should verify the example from requirements', () => {
      // Create Discretionary Funds account (debit account - asset)
      accountService.createAccount({
        id: 'discretionary-funds',
        name: 'Discretionary Funds',
        direction: 'debit',
        balance: 500,
      });

      // Create Cash account (debit account - asset)
      accountService.createAccount({
        id: 'cash',
        name: 'Cash',
        direction: 'debit',
        balance: 0,
      });

      // Withdraw $100 from Discretionary Funds to Cash
      transactionService.createTransaction({
        name: 'Withdraw to wallet',
        entries: [
          {
            account_id: 'cash',
            direction: 'debit', // Increase cash
            amount: 100,
          },
          {
            account_id: 'discretionary-funds',
            direction: 'credit', // Decrease discretionary funds
            amount: 100,
          },
        ],
      });

      const cashAccount = accountService.getAccount('cash');
      const discretionaryAccount = accountService.getAccount('discretionary-funds');

      // Cash (debit account) with debit entry increases balance (same direction)
      expect(cashAccount.balance).toBe(100);
      // Discretionary Funds (debit account) with credit entry decreases balance (opposite direction)
      expect(discretionaryAccount.balance).toBe(400);
    });
  });

  describe('getTransaction', () => {
    it('should retrieve an existing transaction', () => {
      accountService.createAccount({
        id: 'a1',
        direction: 'debit',
      });

      accountService.createAccount({
        id: 'a2',
        direction: 'credit',
      });

      const created = transactionService.createTransaction({
        id: 'txn-123',
        entries: [
          { account_id: 'a1', direction: 'debit', amount: 50 },
          { account_id: 'a2', direction: 'credit', amount: 50 },
        ],
      });

      const retrieved = transactionService.getTransaction('txn-123');
      expect(retrieved.id).toBe(created.id);
    });

    it('should throw error for non-existent transaction', () => {
      expect(() => {
        transactionService.getTransaction('non-existent');
      }).toThrow('Transaction with id non-existent not found');
    });
  });
});