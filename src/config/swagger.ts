/**
 * OpenAPI/Swagger documentation configuration
 */

import swaggerJsdoc from 'swagger-jsdoc';
import { config } from '../config';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Conduit Ledger API',
      version: '1.0.0',
      description: 'A double-entry accounting ledger system for Conduit',
      contact: {
        name: 'Conduit Engineering',
        email: 'engineering@conduit.com',
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT',
      },
    },
    servers: [
      {
        url: `http://localhost:${config.server.port}`,
        description: 'Development server',
      },
      {
        url: 'https://api.conduit.com',
        description: 'Production server',
      },
    ],
    components: {
      schemas: {
        Direction: {
          type: 'string',
          enum: ['debit', 'credit'],
          description: 'Account direction for double-entry bookkeeping',
        },
        Account: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              description: 'Unique identifier for the account',
            },
            name: {
              type: 'string',
              description: 'Optional human-readable account name',
            },
            direction: {
              $ref: '#/components/schemas/Direction',
            },
            balance: {
              type: 'number',
              description: 'Current account balance',
              minimum: 0,
            },
            version: {
              type: 'integer',
              description: 'Version number for optimistic locking',
              minimum: 1,
            },
            createdAt: {
              type: 'string',
              format: 'date-time',
              description: 'Account creation timestamp',
            },
            updatedAt: {
              type: 'string',
              format: 'date-time',
              description: 'Last update timestamp',
            },
          },
          required: ['id', 'direction', 'balance', 'version', 'createdAt', 'updatedAt'],
        },
        CreateAccountRequest: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              description: 'Optional account ID (auto-generated if not provided)',
            },
            name: {
              type: 'string',
              description: 'Optional human-readable account name',
            },
            direction: {
              $ref: '#/components/schemas/Direction',
            },
            balance: {
              type: 'number',
              description: 'Initial balance (default: 0)',
              minimum: 0,
              default: 0,
            },
          },
          required: ['direction'],
        },
        Entry: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              description: 'Unique identifier for the entry',
            },
            account_id: {
              type: 'string',
              description: 'Associated account ID',
            },
            direction: {
              $ref: '#/components/schemas/Direction',
            },
            amount: {
              type: 'number',
              description: 'Entry amount',
              minimum: 0,
            },
          },
          required: ['id', 'account_id', 'direction', 'amount'],
        },
        Transaction: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              description: 'Unique identifier for the transaction',
            },
            name: {
              type: 'string',
              description: 'Optional transaction description',
            },
            entries: {
              type: 'array',
              items: {
                $ref: '#/components/schemas/Entry',
              },
              minItems: 2,
              description: 'Transaction entries (must be balanced)',
            },
            created_at: {
              type: 'string',
              format: 'date-time',
              description: 'Transaction creation timestamp',
            },
            idempotencyKey: {
              type: 'string',
              description: 'Optional key for idempotent operations',
            },
          },
          required: ['id', 'entries', 'created_at'],
        },
        CreateTransactionRequest: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              description: 'Optional transaction ID (auto-generated if not provided)',
            },
            name: {
              type: 'string',
              description: 'Optional transaction description',
            },
            entries: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  account_id: {
                    type: 'string',
                    description: 'Associated account ID',
                  },
                  direction: {
                    $ref: '#/components/schemas/Direction',
                  },
                  amount: {
                    type: 'number',
                    description: 'Entry amount',
                    minimum: 0,
                  },
                },
                required: ['account_id', 'direction', 'amount'],
              },
              minItems: 2,
              description: 'Transaction entries (must be balanced)',
            },
          },
          required: ['entries'],
        },
        Error: {
          type: 'object',
          properties: {
            error: {
              type: 'string',
              description: 'Error message',
            },
            message: {
              type: 'string',
              description: 'Detailed error message',
            },
            details: {
              type: 'object',
              description: 'Additional error details',
            },
            retryAfter: {
              type: 'integer',
              description: 'Timestamp when rate limit resets',
            },
          },
          required: ['error'],
        },
      },
      securitySchemes: {
        ApiKeyAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'X-API-Key',
          description: 'API key for authentication',
        },
      },
      parameters: {
        IdempotencyKey: {
          in: 'header',
          name: 'X-Idempotency-Key',
          schema: {
            type: 'string',
          },
          description: 'Key for ensuring idempotent operations',
        },
        RequestId: {
          in: 'header',
          name: 'X-Request-Id',
          schema: {
            type: 'string',
          },
          description: 'Unique request identifier for tracking',
        },
      },
      responses: {
        BadRequest: {
          description: 'Bad request',
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/Error',
              },
            },
          },
        },
        NotFound: {
          description: 'Resource not found',
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/Error',
              },
            },
          },
        },
        Conflict: {
          description: 'Conflict (e.g., duplicate resource or concurrent update)',
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/Error',
              },
            },
          },
        },
        UnprocessableEntity: {
          description: 'Validation error',
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/Error',
              },
            },
          },
        },
        RateLimitExceeded: {
          description: 'Rate limit exceeded',
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/Error',
              },
            },
          },
          headers: {
            'Retry-After': {
              description: 'Seconds until rate limit resets',
              schema: {
                type: 'integer',
              },
            },
            'X-RateLimit-Limit': {
              description: 'Maximum requests allowed',
              schema: {
                type: 'integer',
              },
            },
            'X-RateLimit-Remaining': {
              description: 'Remaining requests in window',
              schema: {
                type: 'integer',
              },
            },
            'X-RateLimit-Reset': {
              description: 'Rate limit reset timestamp',
              schema: {
                type: 'string',
                format: 'date-time',
              },
            },
          },
        },
        InternalError: {
          description: 'Internal server error',
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/Error',
              },
            },
          },
        },
      },
    },
    tags: [
      {
        name: 'Accounts',
        description: 'Account management operations',
      },
      {
        name: 'Transactions',
        description: 'Transaction operations',
      },
      {
        name: 'Health',
        description: 'Health check endpoint',
      },
    ],
    paths: {
      '/health': {
        get: {
          tags: ['Health'],
          summary: 'Health check',
          description: 'Check if the service is running',
          operationId: 'healthCheck',
          responses: {
            '200': {
              description: 'Service is healthy',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      status: {
                        type: 'string',
                        enum: ['ok'],
                      },
                      timestamp: {
                        type: 'string',
                        format: 'date-time',
                      },
                      uptime: {
                        type: 'number',
                        description: 'Service uptime in seconds',
                      },
                      environment: {
                        type: 'string',
                        description: 'Current environment',
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      '/accounts': {
        post: {
          tags: ['Accounts'],
          summary: 'Create a new account',
          description: 'Create a new account with specified direction and optional initial balance',
          operationId: 'createAccount',
          parameters: [
            {
              $ref: '#/components/parameters/IdempotencyKey',
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/CreateAccountRequest',
                },
                examples: {
                  debitAccount: {
                    summary: 'Create a debit account',
                    value: {
                      name: 'Cash',
                      direction: 'debit',
                      balance: 1000,
                    },
                  },
                  creditAccount: {
                    summary: 'Create a credit account',
                    value: {
                      name: 'Revenue',
                      direction: 'credit',
                      balance: 0,
                    },
                  },
                },
              },
            },
          },
          responses: {
            '201': {
              description: 'Account created successfully',
              content: {
                'application/json': {
                  schema: {
                    $ref: '#/components/schemas/Account',
                  },
                },
              },
            },
            '400': {
              $ref: '#/components/responses/BadRequest',
            },
            '409': {
              $ref: '#/components/responses/Conflict',
            },
            '422': {
              $ref: '#/components/responses/UnprocessableEntity',
            },
            '429': {
              $ref: '#/components/responses/RateLimitExceeded',
            },
            '500': {
              $ref: '#/components/responses/InternalError',
            },
          },
        },
        get: {
          tags: ['Accounts'],
          summary: 'List all accounts',
          description: 'Retrieve a list of all accounts in the ledger',
          operationId: 'listAccounts',
          parameters: [
            {
              in: 'query',
              name: 'direction',
              schema: {
                $ref: '#/components/schemas/Direction',
              },
              description: 'Filter accounts by direction',
            },
          ],
          responses: {
            '200': {
              description: 'List of accounts',
              content: {
                'application/json': {
                  schema: {
                    type: 'array',
                    items: {
                      $ref: '#/components/schemas/Account',
                    },
                  },
                },
              },
            },
            '429': {
              $ref: '#/components/responses/RateLimitExceeded',
            },
            '500': {
              $ref: '#/components/responses/InternalError',
            },
          },
        },
      },
      '/accounts/{id}': {
        get: {
          tags: ['Accounts'],
          summary: 'Get account by ID',
          description: 'Retrieve a specific account by its unique identifier',
          operationId: 'getAccountById',
          parameters: [
            {
              in: 'path',
              name: 'id',
              required: true,
              schema: {
                type: 'string',
              },
              description: 'Account ID',
            },
          ],
          responses: {
            '200': {
              description: 'Account details',
              content: {
                'application/json': {
                  schema: {
                    $ref: '#/components/schemas/Account',
                  },
                },
              },
            },
            '404': {
              $ref: '#/components/responses/NotFound',
            },
            '429': {
              $ref: '#/components/responses/RateLimitExceeded',
            },
            '500': {
              $ref: '#/components/responses/InternalError',
            },
          },
        },
      },
      '/transactions': {
        post: {
          tags: ['Transactions'],
          summary: 'Create a new transaction',
          description: 'Create a balanced transaction with multiple entries',
          operationId: 'createTransaction',
          parameters: [
            {
              $ref: '#/components/parameters/IdempotencyKey',
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/CreateTransactionRequest',
                },
                examples: {
                  simpleTransaction: {
                    summary: 'Simple transfer transaction',
                    value: {
                      name: 'Transfer from cash to revenue',
                      entries: [
                        {
                          account_id: 'cash-account',
                          direction: 'credit',
                          amount: 100,
                        },
                        {
                          account_id: 'revenue-account',
                          direction: 'debit',
                          amount: 100,
                        },
                      ],
                    },
                  },
                  multiEntryTransaction: {
                    summary: 'Multi-entry transaction',
                    value: {
                      name: 'Complex transaction with multiple entries',
                      entries: [
                        {
                          account_id: 'cash-account',
                          direction: 'credit',
                          amount: 500,
                        },
                        {
                          account_id: 'revenue-account',
                          direction: 'debit',
                          amount: 300,
                        },
                        {
                          account_id: 'expense-account',
                          direction: 'debit',
                          amount: 200,
                        },
                      ],
                    },
                  },
                },
              },
            },
          },
          responses: {
            '201': {
              description: 'Transaction created successfully',
              content: {
                'application/json': {
                  schema: {
                    $ref: '#/components/schemas/Transaction',
                  },
                },
              },
            },
            '400': {
              $ref: '#/components/responses/BadRequest',
            },
            '404': {
              $ref: '#/components/responses/NotFound',
            },
            '409': {
              $ref: '#/components/responses/Conflict',
            },
            '422': {
              $ref: '#/components/responses/UnprocessableEntity',
            },
            '429': {
              $ref: '#/components/responses/RateLimitExceeded',
            },
            '500': {
              $ref: '#/components/responses/InternalError',
            },
          },
        },
        get: {
          tags: ['Transactions'],
          summary: 'List all transactions',
          description: 'Retrieve a list of all transactions',
          operationId: 'listTransactions',
          parameters: [
            {
              in: 'query',
              name: 'account_id',
              schema: {
                type: 'string',
              },
              description: 'Filter transactions by account ID',
            },
            {
              in: 'query',
              name: 'start_date',
              schema: {
                type: 'string',
                format: 'date-time',
              },
              description: 'Filter transactions from this date',
            },
            {
              in: 'query',
              name: 'end_date',
              schema: {
                type: 'string',
                format: 'date-time',
              },
              description: 'Filter transactions until this date',
            },
          ],
          responses: {
            '200': {
              description: 'List of transactions',
              content: {
                'application/json': {
                  schema: {
                    type: 'array',
                    items: {
                      $ref: '#/components/schemas/Transaction',
                    },
                  },
                },
              },
            },
            '429': {
              $ref: '#/components/responses/RateLimitExceeded',
            },
            '500': {
              $ref: '#/components/responses/InternalError',
            },
          },
        },
      },
      '/transactions/{id}': {
        get: {
          tags: ['Transactions'],
          summary: 'Get transaction by ID',
          description: 'Retrieve a specific transaction by its unique identifier',
          operationId: 'getTransactionById',
          parameters: [
            {
              in: 'path',
              name: 'id',
              required: true,
              schema: {
                type: 'string',
              },
              description: 'Transaction ID',
            },
          ],
          responses: {
            '200': {
              description: 'Transaction details',
              content: {
                'application/json': {
                  schema: {
                    $ref: '#/components/schemas/Transaction',
                  },
                },
              },
            },
            '404': {
              $ref: '#/components/responses/NotFound',
            },
            '429': {
              $ref: '#/components/responses/RateLimitExceeded',
            },
            '500': {
              $ref: '#/components/responses/InternalError',
            },
          },
        },
      },
    },
    security: [
      {
        ApiKeyAuth: [],
      },
    ],
  },
  apis: ['./src/routes/*.ts'], // Path to the API routes
};

export const swaggerSpec = swaggerJsdoc(options);