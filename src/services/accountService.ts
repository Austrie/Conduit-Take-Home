/**
 * Account service - handles business logic for accounts
 */

import { v4 as uuidv4 } from 'uuid';
import { Account, CreateAccountRequest, LedgerError } from '../types';
import { storage } from '../models/storage';

export class AccountService {
  /**
   * Create a new account
   */
  createAccount(request: CreateAccountRequest): Account {
    // Validate direction
    if (!['debit', 'credit'].includes(request.direction)) {
      throw new LedgerError('Invalid direction. Must be either "debit" or "credit"', 400);
    }

    // Create account object
    const account: Account = {
      id: request.id || uuidv4(),
      name: request.name,
      direction: request.direction,
      balance: request.balance || 0,
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Validate balance is not negative
    if (account.balance < 0) {
      throw new LedgerError('Initial balance cannot be negative', 400);
    }

    // Store and return account
    return storage.createAccount(account);
  }

  /**
   * Get an account by ID
   */
  getAccount(id: string): Account {
    const account = storage.getAccount(id);
    if (!account) {
      throw new LedgerError(`Account with id ${id} not found`, 404);
    }
    return account;
  }

  /**
   * Update account balance (internal use only - called by transaction service)
   */
  updateBalance(accountId: string, balanceChange: number): Account {
    const account = this.getAccount(accountId);
    const newBalance = account.balance + balanceChange;

    // Note: In a real system, you might want to prevent negative balances
    // depending on business requirements

    return storage.updateAccount(accountId, { balance: newBalance });
  }

  /**
   * Get all accounts
   */
  getAllAccounts(): Account[] {
    return storage.getAllAccounts();
  }
}

// Export singleton instance
export const accountService = new AccountService();