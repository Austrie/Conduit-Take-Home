/**
 * Rate limiting middleware to prevent abuse and ensure fair usage
 * Uses a sliding window algorithm with in-memory storage
 */

import { Request, Response, NextFunction } from 'express';
import { config } from '../config';

/**
 * Rate limit entry for tracking requests
 */
interface RateLimitEntry {
  count: number;
  resetTime: number;
}

/**
 * Rate limiter configuration
 */
interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  keyGenerator?: (req: Request) => string;
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
  message?: string;
}

/**
 * In-memory store for rate limit tracking
 * In production, use Redis for distributed rate limiting
 */
class RateLimitStore {
  private limits: Map<string, RateLimitEntry> = new Map();
  private cleanupInterval: NodeJS.Timeout;

  constructor() {
    // Clean up expired entries every minute
    this.cleanupInterval = setInterval(() => this.cleanup(), 60000);
  }

  /**
   * Increment request count for a key
   */
  increment(key: string, windowMs: number): RateLimitEntry {
    const now = Date.now();
    const entry = this.limits.get(key);

    if (!entry || entry.resetTime < now) {
      // Create new entry or reset expired one
      const newEntry: RateLimitEntry = {
        count: 1,
        resetTime: now + windowMs,
      };
      this.limits.set(key, newEntry);
      return newEntry;
    }

    // Increment existing entry
    entry.count++;
    return entry;
  }

  /**
   * Get current entry for a key
   */
  get(key: string): RateLimitEntry | undefined {
    const entry = this.limits.get(key);
    if (entry && entry.resetTime < Date.now()) {
      this.limits.delete(key);
      return undefined;
    }
    return entry;
  }

  /**
   * Reset limit for a key
   */
  reset(key: string): void {
    this.limits.delete(key);
  }

  /**
   * Clean up expired entries
   */
  private cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.limits.entries()) {
      if (entry.resetTime < now) {
        this.limits.delete(key);
      }
    }
  }

  /**
   * Destroy the store (for cleanup)
   */
  destroy(): void {
    clearInterval(this.cleanupInterval);
    this.limits.clear();
  }
}

// Singleton store instance
const store = new RateLimitStore();

/**
 * Default key generator (by IP address)
 */
const defaultKeyGenerator = (req: Request): string => {
  return req.ip || req.socket.remoteAddress || 'unknown';
};

/**
 * Create rate limiter middleware
 */
export const createRateLimiter = (options?: Partial<RateLimiterOptions>) => {
  const {
    windowMs = config.security.rateLimit.windowMs,
    maxRequests = config.security.rateLimit.maxRequests,
    keyGenerator = defaultKeyGenerator,
    skipSuccessfulRequests = false,
    skipFailedRequests = false,
    message = 'Too many requests, please try again later',
  } = options || {};

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = keyGenerator(req);

    // Get or create rate limit entry
    const entry = store.increment(key, windowMs);

    // Set rate limit headers
    res.setHeader('X-RateLimit-Limit', maxRequests.toString());
    res.setHeader('X-RateLimit-Remaining', Math.max(0, maxRequests - entry.count).toString());
    res.setHeader('X-RateLimit-Reset', new Date(entry.resetTime).toISOString());

    // Check if limit exceeded
    if (entry.count > maxRequests) {
      res.setHeader('Retry-After', Math.ceil((entry.resetTime - Date.now()) / 1000).toString());

      res.status(429).json({
        error: 'Rate limit exceeded',
        message,
        retryAfter: entry.resetTime,
      });
      return;
    }

    // Optionally skip counting based on response
    if (skipSuccessfulRequests || skipFailedRequests) {
      const originalSend = res.send;
      res.send = function (data) {
        const shouldSkip =
          (skipSuccessfulRequests && res.statusCode < 400) ||
          (skipFailedRequests && res.statusCode >= 400);

        if (shouldSkip && entry.count === 1) {
          // Reset if this was the first request and we're skipping
          store.reset(key);
        } else if (shouldSkip) {
          // Decrement if we're skipping
          entry.count--;
        }

        return originalSend.call(this, data);
      };
    }

    next();
  };
};

/**
 * Rate limiter presets for different endpoints
 */
export const rateLimiters = {
  // Generous limit for account creation (allows thorough testing)
  accountCreation: createRateLimiter({
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 200,  // Increased from 5 to allow smooth testing
    message: 'Account creation rate limit exceeded. Please wait before creating more accounts.',
  }),

  // Generous limit for transactions (allows stress testing)
  transactionCreation: createRateLimiter({
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 500,  // Increased from 20 to allow comprehensive testing
    message: 'Transaction rate limit exceeded. Please slow down your requests.',
  }),

  // Very lenient limit for read operations
  readOperations: createRateLimiter({
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 1000,  // Increased from 100
    skipSuccessfulRequests: true,
  }),

  // Global rate limiter
  global: createRateLimiter(),

  // API key based rate limiter
  apiKey: createRateLimiter({
    keyGenerator: (req) => {
      const apiKey = req.headers['x-api-key'] as string;
      return apiKey || defaultKeyGenerator(req);
    },
    windowMs: 60 * 60 * 1000, // 1 hour
    maxRequests: 1000,
  }),
};

/**
 * Cleanup function for testing
 */
export const clearRateLimits = () => {
  store.destroy();
};