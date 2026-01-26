#!/usr/bin/env node

/**
 * Edge Case Tester for Conduit Ledger API
 *
 * This script programmatically tests all edge cases and branch conditions
 * for comprehensive coverage validation.
 *
 * Usage:
 *   node edge-case-tester.js        # Uses port 5000 (or PORT env var)
 *   node edge-case-tester.js 5001   # Uses specified port
 *   PORT=5001 node edge-case-tester.js  # Uses env variable
 *
 * Note: Rate limits are set generously (200 accounts/min, 500 transactions/min)
 *       to allow comprehensive testing without interruption.
 */

const http = require('http');

const PORT = process.argv[2] || process.env.PORT || 5000;
const BASE_URL = `http://localhost:${PORT}`;

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

// Test statistics
let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

// Helper function to make HTTP requests
function makeRequest(options, body = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          const jsonData = data ? JSON.parse(data) : null;
          resolve({ status: res.statusCode, data: jsonData });
        } catch (e) {
          resolve({ status: res.statusCode, data: data });
        }
      });
    });

    req.on('error', reject);

    if (body) {
      req.write(JSON.stringify(body));
    }

    req.end();
  });
}

// Test runner function
async function runTest(name, testFn, expectedStatus) {
  totalTests++;
  process.stdout.write(`  Testing: ${name}... `);

  try {
    const result = await testFn();
    if (result.status === expectedStatus) {
      console.log(`${colors.green}✓${colors.reset}`);
      passedTests++;
      return true;
    } else {
      console.log(`${colors.red}✗ (Expected ${expectedStatus}, got ${result.status})${colors.reset}`);
      failedTests++;
      return false;
    }
  } catch (error) {
    console.log(`${colors.red}✗ (Error: ${error.message})${colors.reset}`);
    failedTests++;
    return false;
  }
}

// Test suite runner
async function runTestSuite(suiteName, tests) {
  console.log(`\n${colors.cyan}${colors.bright}${suiteName}${colors.reset}`);
  console.log('='.repeat(50));

  for (const test of tests) {
    await runTest(test.name, test.fn, test.expectedStatus);
  }
}

// Main test execution
async function runAllTests() {
  console.log(`${colors.yellow}Starting Edge Case Tests on port ${PORT}${colors.reset}`);
  const runCommand = PORT === 5000 ? 'npm run dev' : `PORT=${PORT} npm run dev`;
  console.log(`Make sure server is running: ${runCommand}\n`);

  // Wait for server
  await new Promise(resolve => setTimeout(resolve, 1000));

  // Health Check Tests
  await runTestSuite('Health Check Endpoint', [
    {
      name: 'GET /health returns 200',
      expectedStatus: 200,
      fn: () => makeRequest({
        hostname: 'localhost',
        port: PORT,
        path: '/health',
        method: 'GET'
      })
    }
  ]);

  // Account Creation Edge Cases
  await runTestSuite('POST /accounts - Edge Cases', [
    {
      name: 'Valid account with all fields',
      expectedStatus: 201,
      fn: () => makeRequest({
        hostname: 'localhost',
        port: PORT,
        path: '/accounts',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      }, {
        id: `test-${Date.now()}-1`,
        name: 'Test Account',
        direction: 'debit',
        balance: 100
      })
    },
    {
      name: 'Invalid direction returns 400',
      expectedStatus: 400,
      fn: () => makeRequest({
        hostname: 'localhost',
        port: PORT,
        path: '/accounts',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      }, {
        direction: 'invalid'
      })
    },
    {
      name: 'Negative balance returns 400',
      expectedStatus: 400,
      fn: () => makeRequest({
        hostname: 'localhost',
        port: PORT,
        path: '/accounts',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      }, {
        direction: 'debit',
        balance: -100
      })
    },
    {
      name: 'Missing direction returns 400',
      expectedStatus: 400,
      fn: () => makeRequest({
        hostname: 'localhost',
        port: PORT,
        path: '/accounts',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      }, {
        name: 'No Direction'
      })
    }
  ]);

  // Create test accounts for transactions
  const acc1Id = `edge-acc-${Date.now()}-1`;
  const acc2Id = `edge-acc-${Date.now()}-2`;

  await makeRequest({
    hostname: 'localhost',
    port: PORT,
    path: '/accounts',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, { id: acc1Id, direction: 'debit' });

  await makeRequest({
    hostname: 'localhost',
    port: PORT,
    path: '/accounts',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  }, { id: acc2Id, direction: 'credit' });

  // Transaction Edge Cases
  await runTestSuite('POST /transactions - Edge Cases', [
    {
      name: 'Valid balanced transaction',
      expectedStatus: 201,
      fn: () => makeRequest({
        hostname: 'localhost',
        port: PORT,
        path: '/transactions',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      }, {
        entries: [
          { account_id: acc1Id, direction: 'debit', amount: 100 },
          { account_id: acc2Id, direction: 'credit', amount: 100 }
        ]
      })
    },
    {
      name: 'Unbalanced transaction returns 400',
      expectedStatus: 400,
      fn: () => makeRequest({
        hostname: 'localhost',
        port: PORT,
        path: '/transactions',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      }, {
        entries: [
          { account_id: acc1Id, direction: 'debit', amount: 100 },
          { account_id: acc2Id, direction: 'credit', amount: 50 }
        ]
      })
    },
    {
      name: 'Empty entries returns 400',
      expectedStatus: 400,
      fn: () => makeRequest({
        hostname: 'localhost',
        port: PORT,
        path: '/transactions',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      }, {
        entries: []
      })
    },
    {
      name: 'Non-existent account returns 404',
      expectedStatus: 404,
      fn: () => makeRequest({
        hostname: 'localhost',
        port: PORT,
        path: '/transactions',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      }, {
        entries: [
          { account_id: 'non-existent', direction: 'debit', amount: 100 },
          { account_id: acc2Id, direction: 'credit', amount: 100 }
        ]
      })
    },
    {
      name: 'Negative amount returns 400',
      expectedStatus: 400,
      fn: () => makeRequest({
        hostname: 'localhost',
        port: PORT,
        path: '/transactions',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      }, {
        entries: [
          { account_id: acc1Id, direction: 'debit', amount: -100 },
          { account_id: acc2Id, direction: 'credit', amount: 100 }
        ]
      })
    },
    {
      name: 'Zero amount returns 400',
      expectedStatus: 400,
      fn: () => makeRequest({
        hostname: 'localhost',
        port: PORT,
        path: '/transactions',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      }, {
        entries: [
          { account_id: acc1Id, direction: 'debit', amount: 0 },
          { account_id: acc2Id, direction: 'credit', amount: 0 }
        ]
      })
    },
    {
      name: 'Invalid direction returns 400',
      expectedStatus: 400,
      fn: () => makeRequest({
        hostname: 'localhost',
        port: PORT,
        path: '/transactions',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      }, {
        entries: [
          { account_id: acc1Id, direction: 'wrong', amount: 100 },
          { account_id: acc2Id, direction: 'credit', amount: 100 }
        ]
      })
    }
  ]);

  // Retrieval Edge Cases
  await runTestSuite('GET Endpoints - Edge Cases', [
    {
      name: 'GET existing account returns 200',
      expectedStatus: 200,
      fn: () => makeRequest({
        hostname: 'localhost',
        port: PORT,
        path: `/accounts/${acc1Id}`,
        method: 'GET'
      })
    },
    {
      name: 'GET non-existent account returns 404',
      expectedStatus: 404,
      fn: () => makeRequest({
        hostname: 'localhost',
        port: PORT,
        path: '/accounts/non-existent',
        method: 'GET'
      })
    },
    {
      name: 'GET all accounts returns 200',
      expectedStatus: 200,
      fn: () => makeRequest({
        hostname: 'localhost',
        port: PORT,
        path: '/accounts',
        method: 'GET'
      })
    },
    {
      name: 'GET all transactions returns 200',
      expectedStatus: 200,
      fn: () => makeRequest({
        hostname: 'localhost',
        port: PORT,
        path: '/transactions',
        method: 'GET'
      })
    },
    {
      name: 'Unknown endpoint returns 404',
      expectedStatus: 404,
      fn: () => makeRequest({
        hostname: 'localhost',
        port: PORT,
        path: '/unknown',
        method: 'GET'
      })
    }
  ]);

  // Print summary
  console.log('\n' + '='.repeat(50));
  console.log(`${colors.bright}Test Summary:${colors.reset}`);
  console.log(`  Total Tests: ${totalTests}`);
  console.log(`  ${colors.green}Passed: ${passedTests}${colors.reset}`);
  console.log(`  ${colors.red}Failed: ${failedTests}${colors.reset}`);

  const percentage = ((passedTests / totalTests) * 100).toFixed(1);
  const percentColor = percentage >= 95 ? colors.green :
                       percentage >= 80 ? colors.yellow :
                       colors.red;

  console.log(`  ${percentColor}Success Rate: ${percentage}%${colors.reset}`);

  if (failedTests === 0) {
    console.log(`\n${colors.green}${colors.bright}✓ All edge cases passed!${colors.reset}`);
  } else {
    console.log(`\n${colors.red}${colors.bright}✗ Some tests failed. Review the output above.${colors.reset}`);
  }

  process.exit(failedTests === 0 ? 0 : 1);
}

// Run tests
runAllTests().catch(error => {
  console.error(`${colors.red}Fatal error: ${error.message}${colors.reset}`);
  process.exit(1);
});