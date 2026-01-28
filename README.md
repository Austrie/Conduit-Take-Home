# Conduit Ledger: Double-Entry Accounting

A ledger system built with intentionation architectural patterns and testing (based on my FinTech experience at PayPal and DataRobot). I didn't have a lot of time to work on this challenge, but I tried to incorporate my usual FinTech experience.



## Architecture Highlights

Common architectural issues in novice ledger systems (things I trained junior & mid-level engineers NOT to do during my time at DataRobot):
- Large monolithic classes (1000+ lines)
- Business logic mixed with HTTP handling
- Weak typing with excessive `any` usage
- Basic error handling without proper propagation
- Direct database access in controllers

This implementation addresses these issues:
- **Repository Pattern**: Database operations isolated from business logic
- **Unit of Work**: ACID transactions with automatic rollback
- **Optimistic Locking**: Version-based concurrency control
- **Integer Arithmetic**: Financial amounts stored as cents to prevent floating-point errors
- **Persistent Idempotency**: Request deduplication with file-backed storage. Only activated if `-H "Idempotency-Key: abc123"` is in the request.
- **Rate Limiting**: Sliding window algorithm with configurable limits
- **Negative Balance Protection**: Per-account configurability
- **CORS Security**: Environment-specific origin validation
- **Test Coverage**: Unit and integration tests

## Architecture

I decided to use a Layered / N-tier Architecture with a classic Controller to Service to Repository/DB pattern. Sidenote: don't confuse the term `repositorites` with `github repositories`. The term "repositories" in this case comes from the Repository Pattern (a design pattern introduced by Eric Evans in Domain-Driven Design).

  Per-layer breakdown:

  1. Presentation Layer (Controllers/Routes):
    - Files in src/routes/ handle HTTP requests and responses
    - Example: accountRoutes.ts, transactionRoutes.ts
    - Responsible for HTTP concerns, request validation, response formatting
  2. Business Logic Layer (Services):
    - Files in src/services/ contain all business rules
    - Example: accountServiceV2.ts, transactionServiceV2.ts
    - Framework-agnostic, could be reused with different web frameworks
    - Handles validation, business rules, orchestrates operations
  3. Data Access Layer (Repositories):
    - Files in src/repositories/ abstract database operations
    - Implements Repository pattern with interfaces (IAccountRepository, ITransactionRepository)
    - Includes Unit of Work pattern (IUnitOfWork) for transaction management
    - Currently uses in-memory implementation but could swap to any database
  4. Cross-cutting Concerns (Middleware):
    - Files in src/middleware/ handle aspects like rate limiting, CORS, error handling
    - Applied across layers as needed

  The flow is unidirectional: Routes to Services to Repositories to Storage

  Key architectural patterns within this N-tier structure:
  - Repository Pattern: Abstracts data persistence
  - Unit of Work: Manages database transactions atomically
  - Dependency Injection: Services use repository interfaces, not concrete implementations
  - DTO Pattern: Clear request/response types separate from domain models

  This architecture provides good separation of concerns, testability (each layer can be tested independently), and
  flexibility (can swap implementations at any layer without affecting others).



### Service Evolution: V1 (first hour) to V2 (second hour)

The codebase maintains both V1 and V2 service implementations to demonstrate architectural progression.

**V1 Services** (Initial implementation in first hour):
- Direct in-memory storage manipulation
- Basic transaction handling without isolation
- No concurrency control
- Simple error propagation

**V2 Services** (More Production-ready implementation in the second hour):
- Repository pattern for data access abstraction
- Unit of Work for transaction isolation
- Optimistic locking with version fields
- Atomic rollback on any operation failure

```typescript
// V1: Direct storage access, no isolation
const account = storage.accounts.get(id);
account.balance -= amount;  // Race condition risk

// V2: Repository with Unit of Work
await unitOfWork.executeInTransaction(async (uow) => {
  const account = await uow.accounts.findById(id);
  await uow.accounts.updateBalance(id, newBalance, account.version);
  // All operations atomic - commit or rollback together
});
```

V2 services solves the usual issues that you usually dont experience unless you have FinTech experience: lost updates during concurrent access, partial transaction failures leaving inconsistent state, and inability to switch data stores without rewriting business logic.

### Key Design Decisions

**Integer Arithmetic**: All financial amounts stored as cents (integers) to avoid floating-point precision errors. API accepts dollars but converts to cents internally.

**Repository Pattern**: Database operations isolated from business logic. Switch databases without changing application code.

**Unit of Work**: ACID transactions with automatic rollback on failure. All operations succeed or none do.

**Optimistic Locking**: Version-based concurrency control prevents lost updates. Each update checks version field.

**Persistent Idempotency**: Request deduplication survives server restarts. Idempotency keys stored in memory with periodic file backup. Only activated if `-H "Idempotency-Key: abc123"` is in the request.

**Rate Limiting**: Sliding window algorithm with configurable limits. Currently set to 200 accounts/min & 500 transactions/min for testing.

**Negative Balance Protection**: Accounts can be configured to allow or prevent negative balances. Critical for asset accounts vs liability accounts.

**CORS Security**: Production environment validates allowed origins. Development allows all origins for testing convenience.


### Core Functionality

Implements double-entry accounting where debits must equal credits. Transactions are atomic - either all entries succeed or none do.

```typescript
// Common approach with potential issues:
async function transfer(from, to, amount) {
  from.balance -= amount;  // Potential race condition
  to.balance += amount;    // No concurrent update handling
  await save(from);        // Partial failure risk
  await save(to);          // Inconsistent state possible
}

// This implementation:
await unitOfWork.executeInTransaction(async (uow) => {
  const fromAccount = await uow.accounts.findById(fromId);
  const toAccount = await uow.accounts.findById(toId);

  await uow.accounts.updateBalance(fromId,
    fromAccount.balance - amount,
    fromAccount.version  // Version check prevents concurrent updates
  );
  await uow.accounts.updateBalance(toId,
    toAccount.balance + amount,
    toAccount.version
  );

  await uow.transactions.create(transaction);
  // Atomic transaction - all operations succeed or rollback
});
```

## Running It

### Quick Start
```bash
npm install && npm run dev
# API docs: http://localhost:5000/api-docs
# Health: http://localhost:5000/health

# If port 5000 is in use, you can specify a different port:
# PORT=5001 npm run dev
```

## Testing

```bash
npm test  # Runs test suite with coverage reporting
```

## API

Full Swagger docs at `http://localhost:5000/api-docs`

Key endpoints:
- `POST /accounts` - Create account (debit/credit)
- `POST /transactions` - Create transaction (must balance)
- `GET /health` - Health check with database status

Returns appropriate HTTP status codes: 409 for concurrent update conflicts, 429 when rate limited, 400 for validation errors.

## License

This project was created as a technical assessment for Conduit.