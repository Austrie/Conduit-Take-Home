/**
 * Middleware to handle money conversion between API (dollars) and internal (cents)
 */

import { Request, Response, NextFunction } from 'express';
import { dollarsToCents, centsToDollars } from '../utils/money';

/**
 * Convert money values from dollars to cents in request body
 * Used for incoming API requests
 */
export const convertRequestMoney = (fields: string[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      // Convert specified fields in request body
      for (const field of fields) {
        if (req.body && req.body[field] !== undefined) {
          req.body[field] = dollarsToCents(req.body[field]);
        }
      }

      // Handle nested entries in transactions
      if (req.body && req.body.entries && Array.isArray(req.body.entries)) {
        req.body.entries = req.body.entries.map((entry: any) => {
          if (entry.amount !== undefined) {
            return {
              ...entry,
              amount: dollarsToCents(entry.amount)
            };
          }
          return entry;
        });
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};

/**
 * Convert money values from cents to dollars in response
 * Note: This is more complex as it needs to intercept the response
 */
export const convertResponseMoney = () => {
  return (_req: Request, res: Response, next: NextFunction): void => {
    // Check if we've already wrapped this response's json method
    if ((res as any).__moneyConversionApplied) {
      next();
      return;
    }

    (res as any).__moneyConversionApplied = true;
    const originalJson = res.json;

    res.json = function(data: any) {
      // Convert money fields in response
      const converted = convertMoneyFieldsToDisplay(data);
      return originalJson.call(this, converted);
    };

    next();
  };
};

/**
 * Recursively convert money fields from cents to dollars for display
 */
function convertMoneyFieldsToDisplay(data: any): any {
  if (data === null || data === undefined) {
    return data;
  }

  // Handle arrays
  if (Array.isArray(data)) {
    return data.map(item => convertMoneyFieldsToDisplay(item));
  }

  // Handle objects
  if (typeof data === 'object') {
    const converted = { ...data };

    // Convert balance field
    if ('balance' in converted && typeof converted.balance === 'number') {
      converted.balance = centsToDollars(converted.balance);
    }

    // Convert amount field
    if ('amount' in converted && typeof converted.amount === 'number') {
      converted.amount = centsToDollars(converted.amount);
    }

    // Handle nested entries
    if ('entries' in converted && Array.isArray(converted.entries)) {
      converted.entries = converted.entries.map((entry: any) =>
        convertMoneyFieldsToDisplay(entry)
      );
    }

    // Handle nested arrays/objects
    for (const key in converted) {
      if (key !== 'balance' && key !== 'amount' && key !== 'entries') {
        if (typeof converted[key] === 'object') {
          converted[key] = convertMoneyFieldsToDisplay(converted[key]);
        }
      }
    }

    return converted;
  }

  return data;
}