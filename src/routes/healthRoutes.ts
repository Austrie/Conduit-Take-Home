/**
 * Health check routes with database connectivity check
 */

import { Router, Request, Response } from 'express';
import { config } from '../config';
import { ConnectionPoolManager } from '../database/DatabaseConnection';

const router = Router();

/**
 * GET /health - Basic health check
 */
router.get('/health', async (_req: Request, res: Response) => {
  try {
    const poolManager = ConnectionPoolManager.getInstance();
    const dbStatus = await poolManager.healthCheck();

    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: config.env,
      version: process.env.npm_package_version || '1.0.0',
      database: {
        connected: Object.values(dbStatus).every(status => status === true),
        connections: dbStatus,
      },
    });
  } catch (error) {
    // Even if database is down, service is still partially healthy
    res.status(503).json({
      status: 'degraded',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: config.env,
      error: 'Database health check failed',
    });
  }
});

/**
 * GET /health/live - Liveness probe for Kubernetes
 */
router.get('/health/live', (_req: Request, res: Response) => {
  res.json({
    status: 'alive',
    timestamp: new Date().toISOString(),
  });
});

/**
 * GET /health/ready - Readiness probe for Kubernetes
 */
router.get('/health/ready', async (_req: Request, res: Response): Promise<void> => {
  try {
    const poolManager = ConnectionPoolManager.getInstance();
    const connection = await poolManager.getConnection();

    if (!connection.isConnected()) {
      res.status(503).json({
        status: 'not ready',
        message: 'Database connection not established',
      });
      return;
    }

    // Test database query
    await connection.executeQuery('SELECT 1');

    res.json({
      status: 'ready',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(503).json({
      status: 'not ready',
      message: 'Service dependencies not available',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;