/**
 * Configuration management module
 * Centralizes all configuration with validation and type safety
 */

import * as dotenv from 'dotenv';
import * as Joi from 'joi';

// Load environment variables
dotenv.config();

/**
 * Configuration schema validation
 */
const configSchema = Joi.object({
  // Server configuration
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test', 'staging')
    .default('development'),
  PORT: Joi.number().port().default(5000),
  API_VERSION: Joi.string().default('v1'),

  // Database configuration (for future use)
  DATABASE_URL: Joi.string().uri().optional(),
  DATABASE_POOL_MIN: Joi.number().min(0).default(2),
  DATABASE_POOL_MAX: Joi.number().min(1).default(10),
  DATABASE_TIMEOUT: Joi.number().min(1000).default(30000),

  // Security configuration
  RATE_LIMIT_WINDOW_MS: Joi.number().default(15 * 60 * 1000), // 15 minutes
  RATE_LIMIT_MAX_REQUESTS: Joi.number().default(100),
  ENABLE_CORS: Joi.boolean().default(true),
  CORS_ALLOWED_ORIGINS: Joi.string().default('*'), // Comma-separated list or '*'
  CORS_ALLOWED_METHODS: Joi.string().default('GET,POST,PUT,DELETE,OPTIONS'),
  CORS_ALLOWED_HEADERS: Joi.string().default('Content-Type,Authorization,Idempotency-Key'),
  CORS_CREDENTIALS: Joi.boolean().default(true),

  // Logging configuration
  LOG_LEVEL: Joi.string()
    .valid('error', 'warn', 'info', 'debug', 'verbose')
    .default('info'),
  LOG_FORMAT: Joi.string()
    .valid('json', 'simple')
    .default('json'),
  ENABLE_AUDIT_LOG: Joi.boolean().default(true),

  // Feature flags
  ENABLE_IDEMPOTENCY: Joi.boolean().default(true),
  ENABLE_TRANSACTION_ROLLBACK: Joi.boolean().default(true),
  ENABLE_SWAGGER_UI: Joi.boolean().default(true),
  ENABLE_METRICS: Joi.boolean().default(false),

  // Business rules
  MAX_TRANSACTION_AMOUNT: Joi.number().min(0).default(1000000),
  MIN_TRANSACTION_AMOUNT: Joi.number().min(0).default(0.01),
  TRANSACTION_DECIMAL_PLACES: Joi.number().min(0).max(4).default(2),
  ALLOW_NEGATIVE_BALANCES: Joi.boolean().default(true),

  // Performance configuration
  CACHE_TTL_SECONDS: Joi.number().min(0).default(300), // 5 minutes
  MAX_CONCURRENT_TRANSACTIONS: Joi.number().min(1).default(100),
  REQUEST_TIMEOUT_MS: Joi.number().min(1000).default(30000),
}).unknown(true); // Allow additional environment variables

/**
 * Validate and build configuration object
 */
const buildConfig = () => {
  const { error, value } = configSchema.validate(process.env, {
    abortEarly: false,
    stripUnknown: true,
  });

  if (error) {
    throw new Error(
      `Configuration validation error: ${error.details
        .map((detail) => detail.message)
        .join(', ')}`
    );
  }

  return value;
};

// Build and export configuration
const configValues = buildConfig();

/**
 * Typed configuration object
 */
export const config = {
  // Environment
  env: configValues.NODE_ENV as 'development' | 'production' | 'test' | 'staging',
  isDevelopment: configValues.NODE_ENV === 'development',
  isProduction: configValues.NODE_ENV === 'production',
  isTest: configValues.NODE_ENV === 'test',

  // Server
  server: {
    port: configValues.PORT as number,
    apiVersion: configValues.API_VERSION as string,
    requestTimeout: configValues.REQUEST_TIMEOUT_MS as number,
  },

  // Database
  database: {
    url: configValues.DATABASE_URL as string | undefined,
    pool: {
      min: configValues.DATABASE_POOL_MIN as number,
      max: configValues.DATABASE_POOL_MAX as number,
    },
    timeout: configValues.DATABASE_TIMEOUT as number,
  },

  // Security
  security: {
    rateLimit: {
      windowMs: configValues.RATE_LIMIT_WINDOW_MS as number,
      maxRequests: configValues.RATE_LIMIT_MAX_REQUESTS as number,
    },
    cors: {
      enabled: configValues.ENABLE_CORS as boolean,
      allowedOrigins: (configValues.CORS_ALLOWED_ORIGINS as string).split(',').map(o => o.trim()),
      allowedMethods: (configValues.CORS_ALLOWED_METHODS as string).split(','),
      allowedHeaders: (configValues.CORS_ALLOWED_HEADERS as string).split(','),
      credentials: configValues.CORS_CREDENTIALS as boolean,
    },
  },

  // Logging
  logging: {
    level: configValues.LOG_LEVEL as string,
    format: configValues.LOG_FORMAT as string,
    auditEnabled: configValues.ENABLE_AUDIT_LOG as boolean,
  },

  // Features
  features: {
    idempotency: configValues.ENABLE_IDEMPOTENCY as boolean,
    transactionRollback: configValues.ENABLE_TRANSACTION_ROLLBACK as boolean,
    swaggerUI: configValues.ENABLE_SWAGGER_UI as boolean,
    metrics: configValues.ENABLE_METRICS as boolean,
  },

  // Business rules
  businessRules: {
    maxTransactionAmount: configValues.MAX_TRANSACTION_AMOUNT as number,
    minTransactionAmount: configValues.MIN_TRANSACTION_AMOUNT as number,
    decimalPlaces: configValues.TRANSACTION_DECIMAL_PLACES as number,
    allowNegativeBalances: configValues.ALLOW_NEGATIVE_BALANCES as boolean,
  },

  // Performance
  performance: {
    cacheTTL: configValues.CACHE_TTL_SECONDS as number,
    maxConcurrentTransactions: configValues.MAX_CONCURRENT_TRANSACTIONS as number,
  },
};

/**
 * Validate configuration on startup
 */
export const validateConfig = (): void => {
  console.log('Configuration loaded successfully');
  console.log(`Environment: ${config.env}`);
  console.log(`Server will run on port: ${config.server.port}`);
  console.log(`API Version: ${config.server.apiVersion}`);

  if (config.isProduction && !config.database.url) {
    console.warn('WARNING: Running in production without DATABASE_URL configured');
  }

  if (config.isProduction && config.security.cors.allowedOrigins.includes('*')) {
    console.warn('WARNING: CORS is set to allow all origins in production');
  }
};