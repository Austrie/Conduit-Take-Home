/**
 * Core types for the double-entry accounting ledger system
 */

export type Direction = 'debit' | 'credit';

/**
 * Represents an account in the ledger system
 */
export interface Account {
  id: string;
  name?: string;
  direction: Direction;
  balance: number; // Amount in cents (integer) to avoid floating point errors
  allowNegativeBalance?: boolean; // Whether account can go negative (default: false)
  version: number; // For optimistic locking
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Represents an entry in a transaction
 */
export interface Entry {
  id: string;
  account_id: string;
  direction: Direction;
  amount: number; // Amount in cents (integer) to avoid floating point errors
}

/**
 * Represents a transaction containing multiple entries
 */
export interface Transaction {
  id: string;
  name?: string;
  entries: Entry[];
  created_at: Date;
  idempotencyKey?: string;
}

/**
 * Request body for creating an account
 */
export interface CreateAccountRequest {
  id?: string;
  name?: string;
  direction: Direction;
  balance?: number;
  allowNegativeBalance?: boolean;
}

/**
 * Request body for creating a transaction
 */
export interface CreateTransactionRequest {
  id?: string;
  name?: string;
  entries: Omit<Entry, 'id'>[];
  idempotencyKey?: string;
}

/**
 * Error response structure
 */
export interface ErrorResponse {
  error: string;
  details?: any;
}

/**
 * Custom error class for ledger-specific errors
 */
export class LedgerError extends Error {
  constructor(
    message: string,
    public statusCode: number = 400,
    public details?: any
  ) {
    super(message);
    this.name = 'LedgerError';
  }
}