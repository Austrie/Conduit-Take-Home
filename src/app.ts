/**
 * Express application setup
 */

import express, { Application } from 'express';
import swaggerUi from 'swagger-ui-express';
import accountRoutes from './routes/accountRoutes';
import transactionRoutes from './routes/transactionRoutes';
import healthRoutes from './routes/healthRoutes';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { corsMiddleware } from './middleware/cors';
import { swaggerSpec } from './config/swagger';
import { config } from './config';
import { ConnectionPoolManager, DatabaseMigration } from './database/DatabaseConnection';

/**
 * Initialize database connection
 */
async function initializeDatabase(): Promise<void> {
  try {
    // Get connection from pool manager (it will create and connect if needed)
    const poolManager = ConnectionPoolManager.getInstance();
    const connection = await poolManager.getConnection('default');

    // Run migrations if in production
    if (config.isProduction) {
      const migration = new DatabaseMigration(connection);
      await migration.runMigrations();
    }

    console.log('Database initialized successfully');
  } catch (error) {
    console.error('Failed to initialize database:', error);
    // In development, continue without database
    if (config.isProduction) {
      throw error;
    }
  }
}

/**
 * Create and configure Express application
 */
export function createApp(): Application {
  const app = express();

  // Initialize database on startup (skip in test environment)
  if (process.env.NODE_ENV !== 'test') {
    initializeDatabase().catch(console.error);
  }

  // Middleware
  app.use(corsMiddleware()); // CORS must come before routes
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Swagger documentation
  if (config.features.swaggerUI) {
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
      customCss: '.swagger-ui .topbar { display: none }',
      customSiteTitle: 'Conduit Ledger API Documentation',
    }));

    // Redirect root to API docs
    app.get('/', (_req, res) => {
      res.redirect('/api-docs');
    });
  }

  // Health routes (includes /health, /health/live, /health/ready)
  app.use(healthRoutes);

  // API routes
  app.use(accountRoutes);
  app.use(transactionRoutes);

  // Error handling (must be last)
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp();