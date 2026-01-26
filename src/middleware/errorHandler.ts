/**
 * Error handling middleware
 */

import { Request, Response, NextFunction } from 'express';
import { LedgerError } from '../types';

/**
 * Global error handler middleware
 */
export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof LedgerError) {
    res.status(err.statusCode).json({
      error: err.message,
      details: err.details,
    });
  } else {
    console.error('Unexpected error:', err);
    res.status(500).json({
      error: 'Internal server error',
      details: process.env.NODE_ENV === 'development' ? err.message : undefined,
    });
  }
}

/**
 * 404 handler
 */
export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    error: 'Endpoint not found',
  });
}