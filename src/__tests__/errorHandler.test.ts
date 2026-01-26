/**
 * Tests for error handling middleware
 */

import { Request, Response, NextFunction } from 'express';
import { errorHandler, notFoundHandler } from '../middleware/errorHandler';
import { LedgerError } from '../types';

describe('Error Handler Middleware', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let nextFunction: NextFunction;

  beforeEach(() => {
    mockRequest = {};
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    nextFunction = jest.fn();
  });

  describe('errorHandler', () => {
    it('should handle LedgerError with custom status code', () => {
      const ledgerError = new LedgerError('Test error', 400, { field: 'test' });

      errorHandler(
        ledgerError,
        mockRequest as Request,
        mockResponse as Response,
        nextFunction
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Test error',
        details: { field: 'test' },
      });
    });

    it('should handle generic Error with 500 status', () => {
      const genericError = new Error('Unexpected error');
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';

      // Mock console.error to prevent test output noise
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

      errorHandler(
        genericError,
        mockRequest as Request,
        mockResponse as Response,
        nextFunction
      );

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Internal server error',
        details: 'Unexpected error',
      });
      expect(consoleErrorSpy).toHaveBeenCalledWith('Unexpected error:', genericError);

      consoleErrorSpy.mockRestore();
      process.env.NODE_ENV = originalEnv;
    });

    it('should hide error details in production', () => {
      const genericError = new Error('Sensitive error');
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      // Mock console.error to prevent test output noise
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

      errorHandler(
        genericError,
        mockRequest as Request,
        mockResponse as Response,
        nextFunction
      );

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Internal server error',
        details: undefined,
      });

      consoleErrorSpy.mockRestore();
      process.env.NODE_ENV = originalEnv;
    });
  });

  describe('notFoundHandler', () => {
    it('should return 404 with error message', () => {
      notFoundHandler(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Endpoint not found',
      });
    });
  });
});