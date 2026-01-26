/**
 * Async handler middleware to wrap async route handlers
 * Eliminates need for try-catch blocks in every route
 */

import { Request, Response, NextFunction, RequestHandler } from 'express';

/**
 * Wraps async functions to properly handle errors
 * @param fn The async function to wrap
 * @returns Express request handler
 */
export const asyncHandler = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
): RequestHandler => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * Type-safe async handler for routes that return values
 */
export const asyncRoute = <T = any>(
  fn: (req: Request, res: Response) => Promise<T>
): RequestHandler => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await fn(req, res);
      if (!res.headersSent) {
        res.json(result);
      }
    } catch (error) {
      next(error);
    }
  };
};

/**
 * Async middleware wrapper
 */
export const asyncMiddleware = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) => {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
};