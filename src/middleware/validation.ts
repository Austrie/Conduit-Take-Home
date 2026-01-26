/**
 * Input validation middleware using Joi
 * Ensures all incoming requests meet schema requirements
 */

import { Request, Response, NextFunction } from 'express';
import * as Joi from 'joi';
import { config } from '../config';

/**
 * Validation schemas for different endpoints
 */
export const validationSchemas = {
  // Account schemas
  createAccount: Joi.object({
    id: Joi.string().uuid().optional(),
    name: Joi.string().max(255).optional(),
    direction: Joi.string().valid('debit', 'credit').required(),
    balance: Joi.number()
      .min(0)
      .precision(config.businessRules.decimalPlaces)
      .optional()
      .default(0),
  }),

  // Transaction schemas
  createTransaction: Joi.object({
    id: Joi.string().uuid().optional(),
    name: Joi.string().max(255).optional(),
    entries: Joi.array()
      .min(2)
      .items(
        Joi.object({
          account_id: Joi.string().uuid().required(),
          direction: Joi.string().valid('debit', 'credit').required(),
          amount: Joi.number()
            .positive()
            .min(config.businessRules.minTransactionAmount)
            .max(config.businessRules.maxTransactionAmount)
            .precision(config.businessRules.decimalPlaces)
            .required(),
        })
      )
      .required(),
  }),

  // Query parameter schemas
  listAccounts: Joi.object({
    limit: Joi.number().integer().min(1).max(100).optional(),
    offset: Joi.number().integer().min(0).optional(),
    direction: Joi.string().valid('debit', 'credit').optional(),
  }),

  listTransactions: Joi.object({
    limit: Joi.number().integer().min(1).max(100).optional(),
    offset: Joi.number().integer().min(0).optional(),
    startDate: Joi.date().iso().optional(),
    endDate: Joi.date().iso().optional(),
    accountId: Joi.string().uuid().optional(),
  }),

  // Path parameter schemas
  accountId: Joi.object({
    id: Joi.string().uuid().required(),
  }),

  transactionId: Joi.object({
    id: Joi.string().uuid().required(),
  }),
};

/**
 * Validation error formatter
 */
const formatValidationErrors = (error: Joi.ValidationError) => {
  return {
    error: 'Validation Error',
    details: error.details.map((detail) => ({
      field: detail.path.join('.'),
      message: detail.message,
      type: detail.type,
    })),
  };
};

/**
 * Create validation middleware for request body
 */
export const validateBody = (schema: Joi.Schema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });

    if (error) {
      res.status(400).json(formatValidationErrors(error));
      return;
    }

    // Replace body with validated and sanitized value
    req.body = value;
    next();
  };
};

/**
 * Create validation middleware for query parameters
 */
export const validateQuery = (schema: Joi.Schema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const { error, value } = schema.validate(req.query, {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });

    if (error) {
      res.status(400).json(formatValidationErrors(error));
      return;
    }

    // Replace query with validated and sanitized value
    req.query = value;
    next();
  };
};

/**
 * Create validation middleware for path parameters
 */
export const validateParams = (schema: Joi.Schema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const { error, value } = schema.validate(req.params, {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });

    if (error) {
      res.status(400).json(formatValidationErrors(error));
      return;
    }

    // Replace params with validated and sanitized value
    req.params = value;
    next();
  };
};

/**
 * Input sanitization middleware
 */
export const sanitizeInput = (req: Request, _res: Response, next: NextFunction) => {
  // Sanitize common XSS vectors
  const sanitize = (obj: any): any => {
    if (typeof obj === 'string') {
      // Remove script tags and other potentially dangerous content
      return obj
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/javascript:/gi, '')
        .replace(/on\w+\s*=/gi, '');
    }

    if (Array.isArray(obj)) {
      return obj.map(sanitize);
    }

    if (obj && typeof obj === 'object') {
      const sanitized: any = {};
      for (const key in obj) {
        if (obj.hasOwnProperty(key)) {
          sanitized[key] = sanitize(obj[key]);
        }
      }
      return sanitized;
    }

    return obj;
  };

  req.body = sanitize(req.body);
  req.query = sanitize(req.query);
  req.params = sanitize(req.params);

  next();
};

/**
 * Content-Type validation middleware
 */
export const validateContentType = (req: Request, res: Response, next: NextFunction): void => {
  // Only check for POST, PUT, PATCH requests
  if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
    const contentType = req.headers['content-type'];

    if (!contentType || !contentType.includes('application/json')) {
      res.status(415).json({
        error: 'Unsupported Media Type',
        details: 'Content-Type must be application/json',
      });
      return;
    }
  }

  next();
};

/**
 * UUID validation helper
 */
export const isValidUUID = (uuid: string): boolean => {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
};

/**
 * Amount validation helper
 */
export const isValidAmount = (amount: number): boolean => {
  if (amount <= 0) return false;
  if (amount < config.businessRules.minTransactionAmount) return false;
  if (amount > config.businessRules.maxTransactionAmount) return false;

  // Check decimal places
  const decimalPlaces = (amount.toString().split('.')[1] || '').length;
  if (decimalPlaces > config.businessRules.decimalPlaces) return false;

  return true;
};