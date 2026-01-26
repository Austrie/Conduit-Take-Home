/**
 * Tests for health routes and middleware
 */

import request from 'supertest';
import { createApp } from '../app';
import { addAllowedOrigin } from '../middleware/cors';
import { formatMoney } from '../utils/money';
import { Application } from 'express';

describe('Health Routes and Middleware Tests', () => {
  let app: Application;

  beforeAll(() => {
    app = createApp();
  });

  describe('Health Check Routes', () => {
    it('GET /health should return 200 with status', async () => {
      const response = await request(app).get('/health');
      expect(response.status).toBe(200);
      expect(response.body.status).toBe('healthy');
      expect(response.body.timestamp).toBeDefined();
    });

    it('GET /health/live should return 200', async () => {
      const response = await request(app).get('/health/live');
      expect(response.status).toBe(200);
      expect(response.body.status).toBe('alive');
    });

    it('GET /health/ready should return readiness status', async () => {
      const response = await request(app).get('/health/ready');
      expect(response.status).toBe(200);
      expect(response.body.status).toBeDefined();
      // Health/ready doesn't have checks in this implementation
    });

    it('should include database status in health check', async () => {
      const response = await request(app).get('/health');
      expect(response.body.database).toBeDefined();
    });

    it('should include environment info in health check', async () => {
      const response = await request(app).get('/health');
      expect(response.body.environment).toBeDefined();
      expect(response.body.version).toBeDefined();
    });

    it('should include uptime in health check', async () => {
      const response = await request(app).get('/health');
      expect(response.body.uptime).toBeDefined();
      expect(typeof response.body.uptime).toBe('number');
    });
  });

  describe('404 Handler', () => {
    it('should return 404 for unknown routes', async () => {
      const response = await request(app).get('/unknown-route-that-does-not-exist');
      expect(response.status).toBe(404);
      expect(response.body.error).toContain('not found');
    });

    it('should return 404 for POST to unknown route', async () => {
      const response = await request(app)
        .post('/unknown-route')
        .send({ test: 'data' });
      expect(response.status).toBe(404);
    });
  });

  describe('CORS Middleware', () => {
    it('should set CORS headers', async () => {
      const response = await request(app)
        .get('/health')
        .set('Origin', 'http://localhost:3000');

      expect(response.headers['access-control-allow-origin']).toBeDefined();
    });

    it('should handle preflight requests', async () => {
      const response = await request(app)
        .options('/accounts')
        .set('Origin', 'http://localhost:3000')
        .set('Access-Control-Request-Method', 'POST');

      // Express cors middleware returns 200 for OPTIONS in test environment
      expect(response.status).toBe(200);
    });

    it('should add allowed origin', () => {
      // Test the addAllowedOrigin function
      addAllowedOrigin('http://test.example.com');
      // Function should not throw
    });
  });

  describe('Money Utilities - Additional', () => {
    it('formatMoney should format various amounts', () => {
      expect(formatMoney(0)).toBe('$0.00');
      expect(formatMoney(1)).toBe('$0.01');
      expect(formatMoney(99)).toBe('$0.99');
      expect(formatMoney(100)).toBe('$1.00');
      expect(formatMoney(1000)).toBe('$10.00');
      expect(formatMoney(999999)).toBe('$9999.99');
    });

    it('formatMoney should handle negative amounts', () => {
      expect(formatMoney(-100)).toBe('$-1.00');
      expect(formatMoney(-1)).toBe('$-0.01');
    });
  });

  describe('Error Handling', () => {
    it('should handle malformed JSON', async () => {
      const response = await request(app)
        .post('/accounts')
        .set('Content-Type', 'application/json')
        .send('{ invalid json');

      // Express returns 500 for malformed JSON
      expect(response.status).toBe(500);
    });

    it('should create account without explicit content-type', async () => {
      const response = await request(app)
        .post('/accounts')
        .send({ direction: 'debit' });

      // Express accepts JSON even without content-type header
      expect(response.status).toBe(201);
    });
  });
});