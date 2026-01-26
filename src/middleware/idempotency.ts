/**
 * Idempotency middleware to prevent duplicate transactions
 * Critical for financial systems to avoid double-charging
 */

import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { config } from '../config';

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
 * Idempotency store (in production, use Redis or similar)
 */
class IdempotencyStore {
  private cache: Map<string, IdempotencyEntry> = new Map();
  private ttl: number; // Time-to-live in milliseconds

  constructor(ttlSeconds: number = 86400) {
    // Default 24 hours
    this.ttl = ttlSeconds * 1000;

    // Clean up expired entries periodically
    setInterval(() => this.cleanupExpired(), 60000); // Every minute
  }

  /**
   * Get an idempotency entry
   */
  get(key: string): IdempotencyEntry | null {
    const entry = this.cache.get(key);

    if (!entry) {
      return null;
    }

    // Check if entry has expired
    if (Date.now() - entry.timestamp > this.ttl) {
      this.cache.delete(key);
      return null;
    }

    return entry;
  }

  /**
   * Set an idempotency entry
   */
  set(key: string, entry: IdempotencyEntry): void {
    this.cache.set(key, entry);
  }

  /**
   * Update an entry with response
   */
  updateWithResponse(key: string, status: number, body: any): void {
    const entry = this.cache.get(key);
    if (entry) {
      entry.response = { status, body };
      entry.inProgress = false;
    }
  }

  /**
   * Clean up expired entries
   */
  private cleanupExpired(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > this.ttl) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Clear all entries (for testing)
   */
  clear(): void {
    this.cache.clear();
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
      return res.status(422).json({
        error: 'Idempotency key used with different request',
        details: {
          idempotencyKey,
          message: 'The provided idempotency key has been used with a different request body',
        },
      });
    }

    // If request is still in progress, wait or return 409
    if (existingEntry.inProgress) {
      return res.status(409).json({
        error: 'Request in progress',
        details: {
          idempotencyKey,
          message: 'A request with this idempotency key is currently being processed',
        },
      });
    }

    // If we have a cached response, return it
    if (existingEntry.response) {
      console.log(`Returning cached response for idempotency key: ${idempotencyKey}`);
      return res.status(existingEntry.response.status).json(existingEntry.response.body);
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
  return {
    enabled: config.features.idempotency,
    cacheSize: idempotencyStore['cache'].size,
    ttlSeconds: config.performance.cacheTTL,
  };
};

/**
 * Clear idempotency cache (for testing)
 */
export const clearIdempotencyCache = () => {
  idempotencyStore.clear();
};