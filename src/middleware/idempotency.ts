/**
 * Idempotency middleware to prevent duplicate transactions
 * Critical for financial systems to avoid double-charging
 */

import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { config } from '../config';
import { persistentIdempotencyStore } from './persistentIdempotencyStore';

/**
 * Idempotency cache entry
 */
interface IdempotencyEntry {
  key: string;
  method: string;
  path: string;
  requestHash: string;
  response?: {
    status: number;
    body: any;
  };
  timestamp: number;
  inProgress: boolean;
}

/**
 * Idempotency store wrapper using persistent store
 */
class IdempotencyStore {
  private ttl: number; // Time-to-live in milliseconds

  constructor(ttlSeconds: number = 86400) {
    // Default 24 hours
    this.ttl = ttlSeconds * 1000;
  }

  /**
   * Get an idempotency entry
   */
  get(key: string): IdempotencyEntry | null {
    const persistentEntry = persistentIdempotencyStore.get(key);

    if (!persistentEntry) {
      return null;
    }

    // Convert from persistent format to local format
    return {
      key: persistentEntry.idempotencyKey,
      method: '', // Will be set by middleware
      path: '', // Will be set by middleware
      requestHash: persistentEntry.requestHash,
      response: persistentEntry.response,
      timestamp: persistentEntry.createdAt,
      inProgress: persistentEntry.inProgress
    };
  }

  /**
   * Set an idempotency entry
   */
  set(key: string, entry: IdempotencyEntry): void {
    const now = Date.now();
    persistentIdempotencyStore.set(key, {
      idempotencyKey: key,
      requestHash: entry.requestHash,
      response: entry.response,
      inProgress: entry.inProgress,
      createdAt: entry.timestamp || now,
      expiresAt: now + this.ttl
    });
  }

  /**
   * Update an entry with response
   */
  updateWithResponse(key: string, status: number, body: any): void {
    persistentIdempotencyStore.update(key, {
      response: { status, body },
      inProgress: false
    });
  }

  /**
   * Clear all entries (for testing)
   */
  clear(): void {
    persistentIdempotencyStore.clear();
  }
}

// Singleton store instance
const idempotencyStore = new IdempotencyStore(config.performance.cacheTTL);

/**
 * Generate hash of request body for comparison
 */
const generateRequestHash = (body: any): string => {
  const content = JSON.stringify(body || {});
  return crypto.createHash('sha256').update(content).digest('hex');
};

/**
 * Idempotency middleware for POST requests
 */
export const idempotencyMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  // Only apply to POST requests that modify state
  if (req.method !== 'POST' || !config.features.idempotency) {
    return next();
  }

  // Check for idempotency key in headers
  const idempotencyKey = req.headers['idempotency-key'] as string;

  if (!idempotencyKey) {
    // If no idempotency key, proceed without idempotency protection
    // In production, you might want to require it for certain endpoints
    return next();
  }

  // Add to request context
  if (req.context) {
    req.context.idempotencyKey = idempotencyKey;
  }

  const requestHash = generateRequestHash(req.body);
  const existingEntry = idempotencyStore.get(idempotencyKey);

  if (existingEntry) {
    // Check if it's the same request
    if (existingEntry.requestHash !== requestHash) {
      res.status(422).json({
        error: 'Idempotency key used with different request',
        details: {
          idempotencyKey,
          message: 'The provided idempotency key has been used with a different request body',
        },
      });
      return;
    }

    // If request is still in progress, wait or return 409
    if (existingEntry.inProgress) {
      res.status(409).json({
        error: 'Request in progress',
        details: {
          idempotencyKey,
          message: 'A request with this idempotency key is currently being processed',
        },
      });
      return;
    }

    // If we have a cached response, return it
    if (existingEntry.response) {
      console.log(`Returning cached response for idempotency key: ${idempotencyKey}`);
      res.status(existingEntry.response.status).json(existingEntry.response.body);
      return;
    }
  }

  // Create new entry
  const entry: IdempotencyEntry = {
    key: idempotencyKey,
    method: req.method,
    path: req.path,
    requestHash,
    timestamp: Date.now(),
    inProgress: true,
  };

  idempotencyStore.set(idempotencyKey, entry);

  // Intercept the response to cache it
  const originalJson = res.json;
  res.json = function (body: any) {
    // Cache successful responses (2xx status codes)
    if (res.statusCode >= 200 && res.statusCode < 300) {
      idempotencyStore.updateWithResponse(idempotencyKey, res.statusCode, body);
    }
    return originalJson.call(this, body);
  };

  next();
};

/**
 * Get idempotency status for monitoring
 */
export const getIdempotencyStats = () => {
  const stats = persistentIdempotencyStore.getStats();
  return {
    enabled: config.features.idempotency,
    cacheSize: stats.totalEntries,
    inProgress: stats.inProgress,
    cached: stats.cached,
    ttlSeconds: config.performance.cacheTTL,
  };
};

/**
 * Clear idempotency cache (for testing)
 */
export const clearIdempotencyCache = () => {
  idempotencyStore.clear();
};