/**
 * Enhanced Express application with senior-level architecture
 * Implements all production-ready patterns and middleware
 */

import express, { Application } from 'express';
import { config, validateConfig } from './config';
import { container } from './container';

// Middleware imports
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { requestIdMiddleware, requestLoggingMiddleware, performanceMiddleware } from './middleware/requestTracking';
import { idempotencyMiddleware } from './middleware/idempotency';
import { sanitizeInput, validateContentType } from './middleware/validation';

// Route imports
import accountRoutesV1 from './routes/v1/accountRoutes';
import transactionRoutesV1 from './routes/v1/transactionRoutes';

// Legacy route imports (for backward compatibility)
import accountRoutes from './routes/accountRoutes';
import transactionRoutes from './routes/transactionRoutes';

/**
 * Create and configure Express application with all enhancements
 */
export function createEnhancedApp(): Application {
  const app = express();

  // Validate configuration on startup
  validateConfig();

  // ======================
  // Core Middleware
  // ======================

  // Body parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // ======================
  // Security Middleware
  // ======================

  // Content type validation
  app.use(validateContentType);

  // Input sanitization
  app.use(sanitizeInput);

  // ======================
  // Observability Middleware
  // ======================

  // Request tracking
  app.use(requestIdMiddleware);

  // Request logging (if enabled)
  if (config.logging.level !== 'none') {
    app.use(requestLoggingMiddleware);
  }

  // Performance monitoring
  if (config.features.metrics) {
    app.use(performanceMiddleware);
  }

  // ======================
  // Business Logic Middleware
  // ======================

  // Idempotency support
  if (config.features.idempotency) {
    app.use(idempotencyMiddleware);
  }

  // ======================
  // Health & Monitoring Endpoints
  // ======================

  // Enhanced health check with dependency status
  app.get('/health', async (_req, res) => {
    const isHealthy = await container.isHealthy();

    const healthStatus = {
      status: isHealthy ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
      version: config.server.apiVersion,
      environment: config.env,
      services: {
        accounts: 'operational',
        transactions: 'operational',
        audit: config.logging.auditEnabled ? 'operational' : 'disabled',
      },
      features: {
        idempotency: config.features.idempotency,
        transactionRollback: config.features.transactionRollback,
      },
    };

    res.status(isHealthy ? 200 : 503).json(healthStatus);
  });

  // Readiness check for container orchestration
  app.get('/ready', async (_req, res) => {
    const isReady = await container.isHealthy();
    res.status(isReady ? 200 : 503).json({ ready: isReady });
  });

  // Liveness check
  app.get('/alive', (_req, res) => {
    res.status(200).json({ alive: true });
  });

  // ======================
  // API Routes with Versioning
  // ======================

  // V1 API routes (with all improvements)
  const apiV1 = express.Router();
  apiV1.use(accountRoutesV1);
  apiV1.use(transactionRoutesV1);
  app.use('/api/v1', apiV1);

  // Legacy routes (maintain backward compatibility)
  app.use(accountRoutes);
  app.use(transactionRoutes);

  // ======================
  // Metrics & Monitoring
  // ======================

  if (config.features.metrics) {
    app.get('/metrics', (_req, res) => {
      const metrics = {
        process: {
          uptime: process.uptime(),
          memory: process.memoryUsage(),
          cpu: process.cpuUsage(),
        },
        application: {
          environment: config.env,
          version: config.server.apiVersion,
        },
      };

      res.json(metrics);
    });
  }

  // ======================
  // Error Handling (must be last)
  // ======================

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

// Create default enhanced app instance
export default createEnhancedApp();