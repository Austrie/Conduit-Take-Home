/**
 * CORS (Cross-Origin Resource Sharing) Middleware
 * Configures security policies for cross-origin requests
 */

import cors from 'cors';
import { config } from '../config';

/**
 * Get CORS options based on environment
 */
const getCorsOptions = (): cors.CorsOptions => {
  const { allowedOrigins, allowedMethods, allowedHeaders, credentials } = config.security.cors;

  // Development: Allow all origins for easier testing
  if (config.isDevelopment || config.isTest) {
    return {
      origin: true, // Allow all origins in development
      methods: allowedMethods,
      allowedHeaders: allowedHeaders,
      credentials: credentials,
      preflightContinue: false,
      optionsSuccessStatus: 200,
    };
  }

  // Production/Staging: Strict origin checking
  return {
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g., mobile apps, Postman)
      if (!origin) {
        return callback(null, true);
      }

      // Check if wildcard is configured (not recommended for production)
      if (allowedOrigins.includes('*')) {
        return callback(null, true);
      }

      // Check if origin is in allowed list
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      // Origin not allowed
      callback(new Error(`CORS policy: Origin ${origin} is not allowed`));
    },
    methods: allowedMethods,
    allowedHeaders: allowedHeaders,
    credentials: credentials,
    preflightContinue: false,
    optionsSuccessStatus: 200,
    maxAge: 86400, // 24 hours cache for preflight requests
  };
};

/**
 * Create and export CORS middleware
 */
export const corsMiddleware = () => {
  const options = getCorsOptions();

  if (config.security.cors.enabled) {
    console.log('CORS enabled with configuration:', {
      environment: config.env,
      allowedOrigins: config.security.cors.allowedOrigins,
      credentials: config.security.cors.credentials,
    });
  }

  return config.security.cors.enabled ? cors(options) : (_req: any, _res: any, next: any) => next();
};

/**
 * Helper function to add allowed origin dynamically (for testing/development)
 */
export const addAllowedOrigin = (origin: string): void => {
  if (!config.security.cors.allowedOrigins.includes(origin)) {
    config.security.cors.allowedOrigins.push(origin);
    console.log(`Added ${origin} to CORS allowed origins`);
  }
};

/**
 * Helper function to remove allowed origin dynamically
 */
export const removeAllowedOrigin = (origin: string): void => {
  const index = config.security.cors.allowedOrigins.indexOf(origin);
  if (index > -1) {
    config.security.cors.allowedOrigins.splice(index, 1);
    console.log(`Removed ${origin} from CORS allowed origins`);
  }
};