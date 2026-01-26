/**
 * Server entry point
 */

import app from './app';
import { config } from './config';

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`🚀 Ledger server is running on port ${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);

  if (config.features.swaggerUI) {
    console.log(`📚 API Documentation: http://localhost:${PORT}/api-docs`);
  }

  console.log(`\nAvailable endpoints:`);
  console.log(`  POST   http://localhost:${PORT}/accounts`);
  console.log(`  GET    http://localhost:${PORT}/accounts`);
  console.log(`  GET    http://localhost:${PORT}/accounts/:id`);
  console.log(`  POST   http://localhost:${PORT}/transactions`);
  console.log(`  GET    http://localhost:${PORT}/transactions`);
  console.log(`  GET    http://localhost:${PORT}/transactions/:id`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  server.close(() => {
    console.log('HTTP server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('\nSIGINT signal received: closing HTTP server');
  server.close(() => {
    console.log('HTTP server closed');
    process.exit(0);
  });
});

export default server;