/**
 * Request tracking middleware for observability and debugging
 */

import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';

// Extend Express Request type to include tracking fields
declare global {
  namespace Express {
    interface Request {
      id: string;
      startTime: number;
      context: {
        userId?: string;
        correlationId?: string;
        idempotencyKey?: string;
      };
    }
  }
}

/**
 * Generate request ID and attach to request object
 */
export const requestIdMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // Generate or use existing request ID
  const requestId = req.headers['x-request-id'] as string || uuidv4();
  req.id = requestId;

  // Add request ID to response headers
  res.setHeader('X-Request-Id', requestId);

  // Track request start time
  req.startTime = Date.now();

  // Initialize context object
  req.context = {
    correlationId: req.headers['x-correlation-id'] as string,
    idempotencyKey: req.headers['idempotency-key'] as string,
  };

  next();
};

/**
 * Request logging middleware
 */
export const requestLoggingMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // Log request start
  console.log({
    type: 'request_start',
    requestId: req.id,
    method: req.method,
    url: req.url,
    headers: req.headers,
    timestamp: new Date().toISOString(),
  });

  // Log response when finished
  res.on('finish', () => {
    const duration = Date.now() - req.startTime;

    console.log({
      type: 'request_complete',
      requestId: req.id,
      method: req.method,
      url: req.url,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      timestamp: new Date().toISOString(),
    });
  });

  next();
};

/**
 * Performance monitoring middleware
 */
export const performanceMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // Add Server-Timing header for performance monitoring
  const startCpu = process.cpuUsage();

  res.on('finish', () => {
    const duration = Date.now() - req.startTime;
    const endCpu = process.cpuUsage(startCpu);
    const cpuTime = (endCpu.user + endCpu.system) / 1000; // Convert to ms

    res.setHeader(
      'Server-Timing',
      `total;dur=${duration}, cpu;dur=${cpuTime.toFixed(2)}`
    );
  });

  next();
};