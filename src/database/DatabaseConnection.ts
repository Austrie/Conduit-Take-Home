/**
 * Database connection implementation
 * This provides a database abstraction layer for production environments
 */

import { IDatabaseConnection } from '../repositories/interfaces';
import { config } from '../config';

/**
 * Abstract base class for database connections
 */
export abstract class DatabaseConnection implements IDatabaseConnection {
  protected connectionString: string;
  protected isConnectedFlag: boolean = false;
  protected connectionPool: any;

  constructor(connectionString?: string) {
    this.connectionString = connectionString || config.database.url || '';
  }

  abstract connect(): Promise<void>;
  abstract disconnect(): Promise<void>;
  abstract executeQuery<T>(query: string, params?: any[]): Promise<T>;

  isConnected(): boolean {
    return this.isConnectedFlag;
  }
}

/**
 * PostgreSQL implementation of database connection
 * This would be used in production environments
 */
export class PostgresConnection extends DatabaseConnection {
  async connect(): Promise<void> {
    if (this.isConnectedFlag) {
      return;
    }

    // In production, this would use pg library
    // const { Pool } = require('pg');
    // this.connectionPool = new Pool({
    //   connectionString: this.connectionString,
    //   max: config.database.pool.max,
    //   min: config.database.pool.min,
    //   connectionTimeoutMillis: config.database.timeout,
    // });

    // For now, simulate connection
    console.log('Connecting to PostgreSQL database...');
    await new Promise(resolve => setTimeout(resolve, 100));
    this.isConnectedFlag = true;
    console.log('Connected to PostgreSQL database');
  }

  async disconnect(): Promise<void> {
    if (!this.isConnectedFlag) {
      return;
    }

    // In production: await this.connectionPool.end();
    console.log('Disconnecting from PostgreSQL database...');
    await new Promise(resolve => setTimeout(resolve, 100));
    this.isConnectedFlag = false;
    console.log('Disconnected from PostgreSQL database');
  }

  async executeQuery<T>(query: string, params?: any[]): Promise<T> {
    if (!this.isConnectedFlag) {
      throw new Error('Database connection is not established');
    }

    // In production:
    // const result = await this.connectionPool.query(query, params);
    // return result.rows as T;

    // For now, simulate query execution
    console.log('Executing query:', query, 'with params:', params);
    return [] as any as T;
  }
}

/**
 * In-memory implementation for development and testing
 */
export class InMemoryConnection extends DatabaseConnection {
  private data: Map<string, any[]> = new Map();

  async connect(): Promise<void> {
    if (this.isConnectedFlag) {
      return;
    }

    console.log('Using in-memory database connection');
    this.isConnectedFlag = true;

    // Initialize tables
    this.data.set('accounts', []);
    this.data.set('transactions', []);
  }

  async disconnect(): Promise<void> {
    if (!this.isConnectedFlag) {
      return;
    }

    console.log('Closing in-memory database connection');
    this.data.clear();
    this.isConnectedFlag = false;
  }

  async executeQuery<T>(query: string, params?: any[]): Promise<T> {
    if (!this.isConnectedFlag) {
      throw new Error('Database connection is not established');
    }

    // Simplified query parsing for in-memory implementation
    const queryLower = query.toLowerCase();

    if (queryLower.includes('select')) {
      const table = this.extractTableName(query);
      return (this.data.get(table) || []) as any as T;
    }

    if (queryLower.includes('insert')) {
      const table = this.extractTableName(query);
      const records = this.data.get(table) || [];
      // Simplified: would parse params to create record
      records.push(params?.[0] || {});
      this.data.set(table, records);
      return params?.[0] as any as T;
    }

    if (queryLower.includes('update')) {
      // Simplified update logic
      const table = this.extractTableName(query);
      const records = this.data.get(table) || [];
      // Would implement actual update logic
      return records[0] as any as T;
    }

    if (queryLower.includes('delete')) {
      // Simplified delete logic
      const table = this.extractTableName(query);
      this.data.set(table, []);
      return { deleted: true } as any as T;
    }

    throw new Error(`Unsupported query: ${query}`);
  }

  private extractTableName(query: string): string {
    const match = query.match(/(?:from|into|update)\s+(\w+)/i);
    return match ? match[1] : 'unknown';
  }
}

/**
 * Factory function to create appropriate database connection
 */
export function createDatabaseConnection(): IDatabaseConnection {
  if (config.isProduction && config.database.url) {
    return new PostgresConnection(config.database.url);
  }

  // Use in-memory for development/testing
  return new InMemoryConnection();
}

/**
 * Database migration runner
 */
export class DatabaseMigration {
  constructor(private connection: IDatabaseConnection) {}

  /**
   * Run database migrations
   */
  async runMigrations(): Promise<void> {
    if (!this.connection.isConnected()) {
      await this.connection.connect();
    }

    console.log('Running database migrations...');

    // Create accounts table
    const createAccountsTable = `
      CREATE TABLE IF NOT EXISTS accounts (
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255),
        direction VARCHAR(10) NOT NULL CHECK (direction IN ('debit', 'credit')),
        balance DECIMAL(20, 2) NOT NULL DEFAULT 0,
        version INTEGER NOT NULL DEFAULT 1,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `;

    // Create transactions table
    const createTransactionsTable = `
      CREATE TABLE IF NOT EXISTS transactions (
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255),
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        idempotency_key VARCHAR(255) UNIQUE
      )
    `;

    // Create entries table
    const createEntriesTable = `
      CREATE TABLE IF NOT EXISTS entries (
        id VARCHAR(255) PRIMARY KEY,
        transaction_id VARCHAR(255) NOT NULL REFERENCES transactions(id),
        account_id VARCHAR(255) NOT NULL REFERENCES accounts(id),
        direction VARCHAR(10) NOT NULL CHECK (direction IN ('debit', 'credit')),
        amount DECIMAL(20, 2) NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `;

    // Create indices
    const createIndices = [
      'CREATE INDEX IF NOT EXISTS idx_accounts_direction ON accounts(direction)',
      'CREATE INDEX IF NOT EXISTS idx_entries_transaction_id ON entries(transaction_id)',
      'CREATE INDEX IF NOT EXISTS idx_entries_account_id ON entries(account_id)',
      'CREATE INDEX IF NOT EXISTS idx_transactions_idempotency_key ON transactions(idempotency_key)',
    ];

    try {
      // Execute migrations
      await this.connection.executeQuery(createAccountsTable);
      await this.connection.executeQuery(createTransactionsTable);
      await this.connection.executeQuery(createEntriesTable);

      for (const index of createIndices) {
        await this.connection.executeQuery(index);
      }

      console.log('Database migrations completed successfully');
    } catch (error) {
      console.error('Migration failed:', error);
      throw error;
    }
  }
}

/**
 * Connection pool manager for handling multiple connections
 */
export class ConnectionPoolManager {
  private static instance: ConnectionPoolManager;
  private connections: Map<string, IDatabaseConnection> = new Map();

  private constructor() {}

  static getInstance(): ConnectionPoolManager {
    if (!ConnectionPoolManager.instance) {
      ConnectionPoolManager.instance = new ConnectionPoolManager();
    }
    return ConnectionPoolManager.instance;
  }

  /**
   * Get or create a connection
   */
  async getConnection(name: string = 'default'): Promise<IDatabaseConnection> {
    let connection = this.connections.get(name);

    if (!connection) {
      connection = createDatabaseConnection();
      await connection.connect();
      this.connections.set(name, connection);
    }

    if (!connection.isConnected()) {
      await connection.connect();
    }

    return connection;
  }

  /**
   * Close all connections
   */
  async closeAll(): Promise<void> {
    const promises = Array.from(this.connections.values()).map(
      conn => conn.disconnect()
    );
    await Promise.all(promises);
    this.connections.clear();
  }

  /**
   * Health check for all connections
   */
  async healthCheck(): Promise<{ [key: string]: boolean }> {
    const status: { [key: string]: boolean } = {};

    for (const [name, connection] of this.connections.entries()) {
      status[name] = connection.isConnected();
    }

    return status;
  }
}