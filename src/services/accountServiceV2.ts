/**
 * Account Service V2 - Using repository pattern for consistency
 */

import { v4 as uuidv4 } from 'uuid';
import { Account, CreateAccountRequest, LedgerError } from '../types';
import { repositoryManager } from '../repositories/repositoryManager';

export class AccountServiceV2 {
  /**
   * Create a new account
   */
  async createAccount(request: CreateAccountRequest): Promise<Account> {
    const accountRepo = repositoryManager.getAccountRepository();

    // Validate request
    if (!request.direction || !['debit', 'credit'].includes(request.direction)) {
      throw new LedgerError('Account must have a valid direction (debit or credit)', 400);
    }

    // Check if account with same ID already exists
    if (request.id) {
      const existing = await accountRepo.findById(request.id);
      if (existing) {
        throw new LedgerError(`Account with id ${request.id} already exists`, 409);
      }
    }

    // Create account object
    const account: Account = {
      id: request.id || uuidv4(),
      name: request.name,
      direction: request.direction,
      balance: request.balance || 0,
      allowNegativeBalance: request.allowNegativeBalance ?? false, // Default to false
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Validate balance is not negative (unless explicitly allowed)
    if (account.balance < 0 && !account.allowNegativeBalance) {
      throw new LedgerError('Initial balance cannot be negative', 400);
    }

    // Save to repository
    return accountRepo.create(account);
  }

  /**
   * Get an account by ID
   */
  async getAccount(id: string): Promise<Account> {
    const accountRepo = repositoryManager.getAccountRepository();
    const account = await accountRepo.findById(id);

    if (!account) {
      throw new LedgerError(`Account with id ${id} not found`, 404);
    }

    return account;
  }

  /**
   * Get all accounts
   */
  async getAllAccounts(): Promise<Account[]> {
    const accountRepo = repositoryManager.getAccountRepository();
    return accountRepo.findAll();
  }

  /**
   * Update account balance (should generally be done through transactions)
   * This method is primarily for admin/debugging purposes
   */
  async updateBalance(id: string, balanceChange: number): Promise<Account> {
    const unitOfWork = repositoryManager.createUnitOfWork();

    return unitOfWork.executeInTransaction(async (uow) => {
      const account = await uow.accounts.findById(id);
      if (!account) {
        throw new LedgerError(`Account with id ${id} not found`, 404);
      }

      const newBalance = account.balance + balanceChange;

      // Check negative balance protection
      if (newBalance < 0 && !account.allowNegativeBalance) {
        throw new LedgerError(
          `Insufficient funds in account ${id}. Balance would be ${newBalance} cents`,
          400,
          {
            accountId: id,
            currentBalance: account.balance,
            attemptedChange: balanceChange,
            resultingBalance: newBalance
          }
        );
      }

      // Update with version check for optimistic locking
      return uow.accounts.updateBalance(id, newBalance, account.version);
    });
  }
}

// Export singleton instance
export const accountServiceV2 = new AccountServiceV2();