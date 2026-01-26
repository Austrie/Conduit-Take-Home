/**
 * Audit logging service for financial compliance
 * Tracks all critical operations for regulatory requirements
 */

import { config } from '../config';

/**
 * Audit event types
 */
export enum AuditEventType {
  // Account events
  ACCOUNT_CREATED = 'ACCOUNT_CREATED',
  ACCOUNT_UPDATED = 'ACCOUNT_UPDATED',
  ACCOUNT_BALANCE_CHANGED = 'ACCOUNT_BALANCE_CHANGED',

  // Transaction events
  TRANSACTION_CREATED = 'TRANSACTION_CREATED',
  TRANSACTION_FAILED = 'TRANSACTION_FAILED',
  TRANSACTION_ROLLBACK = 'TRANSACTION_ROLLBACK',

  // Security events
  AUTHENTICATION_SUCCESS = 'AUTHENTICATION_SUCCESS',
  AUTHENTICATION_FAILURE = 'AUTHENTICATION_FAILURE',
  AUTHORIZATION_DENIED = 'AUTHORIZATION_DENIED',

  // System events
  SYSTEM_ERROR = 'SYSTEM_ERROR',
  CONFIG_CHANGED = 'CONFIG_CHANGED',
  SERVICE_STARTED = 'SERVICE_STARTED',
  SERVICE_STOPPED = 'SERVICE_STOPPED',
}

/**
 * Audit log entry structure
 */
export interface AuditLogEntry {
  id: string;
  timestamp: Date;
  eventType: AuditEventType;
  requestId?: string;
  userId?: string;
  resourceType?: string;
  resourceId?: string;
  action: string;
  details: Record<string, any>;
  previousState?: Record<string, any>;
  newState?: Record<string, any>;
  result: 'SUCCESS' | 'FAILURE';
  errorMessage?: string;
  ipAddress?: string;
  userAgent?: string;
  duration?: number;
}

/**
 * Audit service class
 */
export class AuditService {
  private static instance: AuditService;
  private auditLogs: AuditLogEntry[] = [];
  private isEnabled: boolean;

  private constructor() {
    this.isEnabled = config.logging.auditEnabled;
  }

  /**
   * Get singleton instance
   */
  static getInstance(): AuditService {
    if (!AuditService.instance) {
      AuditService.instance = new AuditService();
    }
    return AuditService.instance;
  }

  /**
   * Log an audit event
   */
  async log(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): Promise<void> {
    if (!this.isEnabled) {
      return;
    }

    const auditEntry: AuditLogEntry = {
      ...entry,
      id: this.generateAuditId(),
      timestamp: new Date(),
    };

    // Store in memory (in production, this would go to a database)
    this.auditLogs.push(auditEntry);

    // In production, this would be sent to a persistent audit log store
    if (config.isProduction) {
      await this.persistAuditLog(auditEntry);
    }

    // Log to console in development
    if (config.isDevelopment) {
      console.log('AUDIT:', JSON.stringify(auditEntry, null, 2));
    }
  }

  /**
   * Log account creation
   */
  async logAccountCreation(
    accountId: string,
    accountData: Record<string, any>,
    requestId?: string,
    userId?: string
  ): Promise<void> {
    await this.log({
      eventType: AuditEventType.ACCOUNT_CREATED,
      requestId,
      userId,
      resourceType: 'account',
      resourceId: accountId,
      action: 'CREATE_ACCOUNT',
      details: {
        accountData: this.sanitizeAccountData(accountData),
      },
      newState: accountData,
      result: 'SUCCESS',
    });
  }

  /**
   * Log balance change
   */
  async logBalanceChange(
    accountId: string,
    previousBalance: number,
    newBalance: number,
    transactionId: string,
    requestId?: string,
    userId?: string
  ): Promise<void> {
    await this.log({
      eventType: AuditEventType.ACCOUNT_BALANCE_CHANGED,
      requestId,
      userId,
      resourceType: 'account',
      resourceId: accountId,
      action: 'UPDATE_BALANCE',
      details: {
        transactionId,
        balanceChange: newBalance - previousBalance,
      },
      previousState: { balance: previousBalance },
      newState: { balance: newBalance },
      result: 'SUCCESS',
    });
  }

  /**
   * Log transaction creation
   */
  async logTransactionCreation(
    transactionId: string,
    transactionData: Record<string, any>,
    requestId?: string,
    userId?: string,
    idempotencyKey?: string
  ): Promise<void> {
    await this.log({
      eventType: AuditEventType.TRANSACTION_CREATED,
      requestId,
      userId,
      resourceType: 'transaction',
      resourceId: transactionId,
      action: 'CREATE_TRANSACTION',
      details: {
        entries: transactionData.entries,
        totalAmount: this.calculateTransactionTotal(transactionData.entries),
        idempotencyKey,
      },
      newState: transactionData,
      result: 'SUCCESS',
    });
  }

  /**
   * Log transaction failure
   */
  async logTransactionFailure(
    error: Error,
    transactionData: Record<string, any>,
    requestId?: string,
    userId?: string
  ): Promise<void> {
    await this.log({
      eventType: AuditEventType.TRANSACTION_FAILED,
      requestId,
      userId,
      resourceType: 'transaction',
      action: 'CREATE_TRANSACTION',
      details: {
        attemptedData: transactionData,
        errorType: error.name,
      },
      result: 'FAILURE',
      errorMessage: error.message,
    });
  }

  /**
   * Query audit logs
   */
  async query(filters: {
    eventType?: AuditEventType;
    resourceId?: string;
    userId?: string;
    startDate?: Date;
    endDate?: Date;
    result?: 'SUCCESS' | 'FAILURE';
  }): Promise<AuditLogEntry[]> {
    let results = [...this.auditLogs];

    if (filters.eventType) {
      results = results.filter(log => log.eventType === filters.eventType);
    }

    if (filters.resourceId) {
      results = results.filter(log => log.resourceId === filters.resourceId);
    }

    if (filters.userId) {
      results = results.filter(log => log.userId === filters.userId);
    }

    if (filters.startDate) {
      results = results.filter(log => log.timestamp >= filters.startDate!);
    }

    if (filters.endDate) {
      results = results.filter(log => log.timestamp <= filters.endDate!);
    }

    if (filters.result) {
      results = results.filter(log => log.result === filters.result);
    }

    return results;
  }

  /**
   * Get audit trail for a specific resource
   */
  async getAuditTrail(
    resourceType: string,
    resourceId: string
  ): Promise<AuditLogEntry[]> {
    return this.auditLogs.filter(
      log => log.resourceType === resourceType && log.resourceId === resourceId
    );
  }

  /**
   * Generate unique audit ID
   */
  private generateAuditId(): string {
    return `audit_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Sanitize sensitive account data
   */
  private sanitizeAccountData(data: Record<string, any>): Record<string, any> {
    const sanitized = { ...data };
    // Remove or mask sensitive fields
    if (sanitized.password) delete sanitized.password;
    if (sanitized.pin) sanitized.pin = '****';
    return sanitized;
  }

  /**
   * Calculate total transaction amount
   */
  private calculateTransactionTotal(entries: any[]): number {
    return entries.reduce((sum, entry) => {
      return entry.direction === 'debit' ? sum + entry.amount : sum;
    }, 0);
  }

  /**
   * Persist audit log to permanent storage (placeholder for production)
   */
  private async persistAuditLog(entry: AuditLogEntry): Promise<void> {
    // In production, this would:
    // 1. Write to a database with proper indexing
    // 2. Send to a centralized logging service
    // 3. Potentially write to an immutable audit trail
    // 4. Encrypt sensitive data
    console.log('Would persist audit log to database:', entry.id);
  }

  /**
   * Export audit logs for compliance reporting
   */
  async exportAuditLogs(
    startDate: Date,
    endDate: Date,
    format: 'json' | 'csv' = 'json'
  ): Promise<string> {
    const logs = await this.query({ startDate, endDate });

    if (format === 'json') {
      return JSON.stringify(logs, null, 2);
    }

    // CSV export
    const headers = [
      'ID',
      'Timestamp',
      'Event Type',
      'User ID',
      'Resource ID',
      'Action',
      'Result',
      'Error Message',
    ];

    const rows = logs.map(log => [
      log.id,
      log.timestamp.toISOString(),
      log.eventType,
      log.userId || '',
      log.resourceId || '',
      log.action,
      log.result,
      log.errorMessage || '',
    ]);

    return [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(',')),
    ].join('\n');
  }
}

// Export singleton instance
export const auditService = AuditService.getInstance();