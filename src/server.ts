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

  console.log(`\n📝 Rate Limits (generous for testing):`);
  console.log(`  - Account creation: 200/minute`);
  console.log(`  - Transaction creation: 500/minute`);
  console.log(`  - Read operations: 1000/minute`);

  console.log(`\nAvailable endpoints:`);
  console.log(`  POST   http://localhost:${PORT}/accounts`);
  console.log(`  GET    http://localhost:${PORT}/accounts`);
  console.log(`  GET    http://localhost:${PORT}/accounts/:id`);
  console.log(`  POST   http://localhost:${PORT}/transactions`);
  console.log(`  GET    http://localhost:${PORT}/transactions`);
  console.log(`  GET    http://localhost:${PORT}/transactions/:id`);
});

// Handle port binding errors
server.on('error', (error: any) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`\n❌ Port ${PORT} is already in use!`);

    if (PORT === '5000' || PORT === 5000) {
      console.log('\n💡 Port 5000 is commonly used by:');
      console.log('   - Apple AirPlay Receiver (macOS)');
      console.log('   - Docker Registry');
      console.log('   - Other development servers\n');
    }

    console.log('🔧 To fix this, you can:');
    console.log(`   1. Use a different port: PORT=5001 npm run dev`);
    console.log(`   2. Stop the service using port ${PORT}`);
    if (PORT === '5000' || PORT === 5000) {
      console.log(`   3. On macOS: System Settings > AirDrop & Handoff > AirPlay Receiver (turn off)`);
    }
    console.log('\n');
    process.exit(1);
  } else {
    console.error('Server error:', error);
    process.exit(1);
  }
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