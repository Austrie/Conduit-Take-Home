#!/bin/bash

# Manual Testing Script for Conduit Ledger API
# This script tests all edge cases and branches for each route
#
# Usage:
#   ./manual-tests.sh              # Uses default port 5000
#   PORT=5001 ./manual-tests.sh   # Uses custom port if 5000 is occupied

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
PORT="${PORT:-5000}"  # Use PORT env var if set, otherwise default to 5000
BASE_URL="http://localhost:${PORT}"

# Function to print test sections
print_section() {
    echo -e "\n${YELLOW}========================================${NC}"
    echo -e "${YELLOW}$1${NC}"
    echo -e "${YELLOW}========================================${NC}\n"
}

# Function to print test case
print_test() {
    echo -e "${GREEN}TEST:${NC} $1"
}

# Function to print error test
print_error_test() {
    echo -e "${RED}ERROR TEST:${NC} $1"
}

# Start server reminder
echo -e "${YELLOW}Make sure the server is running on port ${PORT}:${NC}"
if [ "${PORT}" != "5000" ]; then
    echo -e "PORT=${PORT} npm run dev\n"
else
    echo -e "npm run dev"
    echo -e "${YELLOW}Note: If port 5000 is in use (e.g., by AirPlay on macOS), run:${NC}"
    echo -e "PORT=5001 npm run dev"
    echo -e "PORT=5001 ./manual-tests.sh\n"
fi
echo "Press Enter to continue..."
read

# ==========================================
# HEALTH CHECK TESTS
# ==========================================
print_section "HEALTH CHECK ENDPOINT TESTS"

print_test "Health check should return 200"
curl -s -o /dev/null -w "Status: %{http_code}\n" ${BASE_URL}/health
curl -s ${BASE_URL}/health | python3 -m json.tool
echo ""

# ==========================================
# ACCOUNT CREATION TESTS
# ==========================================
print_section "POST /accounts - Account Creation Tests"

print_test "Create account with all fields (valid)"
curl -s -X POST ${BASE_URL}/accounts \
  -H "Content-Type: application/json" \
  -d '{
    "id": "acc-test-001",
    "name": "Test Account 001",
    "direction": "debit",
    "balance": 1000
  }' | python3 -m json.tool
echo ""

print_test "Create account with auto-generated ID"
curl -s -X POST ${BASE_URL}/accounts \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Auto ID Account",
    "direction": "credit"
  }' | python3 -m json.tool
echo ""

print_test "Create account with zero balance (default)"
curl -s -X POST ${BASE_URL}/accounts \
  -H "Content-Type: application/json" \
  -d '{
    "id": "acc-test-002",
    "direction": "debit"
  }' | python3 -m json.tool
echo ""

print_error_test "Invalid direction (should return 400)"
curl -s -X POST ${BASE_URL}/accounts \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Invalid Direction",
    "direction": "invalid"
  }' | python3 -m json.tool
echo ""

print_error_test "Negative initial balance (should return 400)"
curl -s -X POST ${BASE_URL}/accounts \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Negative Balance",
    "direction": "debit",
    "balance": -100
  }' | python3 -m json.tool
echo ""

print_error_test "Missing required field - direction (should return 400)"
curl -s -X POST ${BASE_URL}/accounts \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Missing Direction"
  }' | python3 -m json.tool
echo ""

print_error_test "Duplicate account ID (should return 409)"
curl -s -X POST ${BASE_URL}/accounts \
  -H "Content-Type: application/json" \
  -d '{
    "id": "acc-test-001",
    "direction": "credit"
  }' | python3 -m json.tool
echo ""

print_error_test "Invalid JSON (should return 400)"
curl -s -X POST ${BASE_URL}/accounts \
  -H "Content-Type: application/json" \
  -d 'invalid json{' | python3 -m json.tool 2>&1 | head -5
echo ""

# ==========================================
# ACCOUNT RETRIEVAL TESTS
# ==========================================
print_section "GET /accounts/:id - Account Retrieval Tests"

print_test "Get existing account"
curl -s ${BASE_URL}/accounts/acc-test-001 | python3 -m json.tool
echo ""

print_error_test "Get non-existent account (should return 404)"
curl -s ${BASE_URL}/accounts/non-existent-id | python3 -m json.tool
echo ""

print_test "Get account with special characters in ID"
# First create account with special ID
curl -s -X POST ${BASE_URL}/accounts \
  -H "Content-Type: application/json" \
  -d '{
    "id": "acc-123-456-789",
    "direction": "debit"
  }' > /dev/null
curl -s ${BASE_URL}/accounts/acc-123-456-789 | python3 -m json.tool
echo ""

# ==========================================
# LIST ALL ACCOUNTS TESTS
# ==========================================
print_section "GET /accounts - List All Accounts Tests"

print_test "List all accounts"
curl -s ${BASE_URL}/accounts | python3 -m json.tool | head -20
echo ""

# ==========================================
# TRANSACTION CREATION TESTS
# ==========================================
print_section "POST /transactions - Transaction Creation Tests"

# Create accounts for transactions
print_test "Creating test accounts for transactions..."
curl -s -X POST ${BASE_URL}/accounts \
  -H "Content-Type: application/json" \
  -d '{
    "id": "cash-account",
    "name": "Cash",
    "direction": "debit",
    "balance": 5000
  }' > /dev/null

curl -s -X POST ${BASE_URL}/accounts \
  -H "Content-Type: application/json" \
  -d '{
    "id": "revenue-account",
    "name": "Revenue",
    "direction": "credit",
    "balance": 0
  }' > /dev/null

curl -s -X POST ${BASE_URL}/accounts \
  -H "Content-Type: application/json" \
  -d '{
    "id": "expense-account",
    "name": "Expenses",
    "direction": "debit",
    "balance": 0
  }' > /dev/null
echo "Accounts created."
echo ""

print_test "Create valid balanced transaction"
curl -s -X POST ${BASE_URL}/transactions \
  -H "Content-Type: application/json" \
  -d '{
    "id": "txn-001",
    "name": "Cash Sale",
    "entries": [
      {
        "account_id": "cash-account",
        "direction": "debit",
        "amount": 100
      },
      {
        "account_id": "revenue-account",
        "direction": "credit",
        "amount": 100
      }
    ]
  }' | python3 -m json.tool
echo ""

print_test "Create transaction with auto-generated ID"
curl -s -X POST ${BASE_URL}/transactions \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Auto ID Transaction",
    "entries": [
      {
        "account_id": "expense-account",
        "direction": "debit",
        "amount": 50
      },
      {
        "account_id": "cash-account",
        "direction": "credit",
        "amount": 50
      }
    ]
  }' | python3 -m json.tool
echo ""

print_test "Create multi-entry transaction (3+ entries)"
curl -s -X POST ${BASE_URL}/transactions \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Complex Transaction",
    "entries": [
      {
        "account_id": "cash-account",
        "direction": "credit",
        "amount": 150
      },
      {
        "account_id": "expense-account",
        "direction": "debit",
        "amount": 100
      },
      {
        "account_id": "revenue-account",
        "direction": "debit",
        "amount": 50
      }
    ]
  }' | python3 -m json.tool
echo ""

print_test "Transaction with floating point amounts"
curl -s -X POST ${BASE_URL}/transactions \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Floating Point Transaction",
    "entries": [
      {
        "account_id": "cash-account",
        "direction": "debit",
        "amount": 99.99
      },
      {
        "account_id": "revenue-account",
        "direction": "credit",
        "amount": 99.99
      }
    ]
  }' | python3 -m json.tool
echo ""

print_error_test "Unbalanced transaction (should return 400)"
curl -s -X POST ${BASE_URL}/transactions \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Unbalanced",
    "entries": [
      {
        "account_id": "cash-account",
        "direction": "debit",
        "amount": 100
      },
      {
        "account_id": "revenue-account",
        "direction": "credit",
        "amount": 50
      }
    ]
  }' | python3 -m json.tool
echo ""

print_error_test "Transaction with non-existent account (should return 404)"
curl -s -X POST ${BASE_URL}/transactions \
  -H "Content-Type: application/json" \
  -d '{
    "entries": [
      {
        "account_id": "non-existent-account",
        "direction": "debit",
        "amount": 100
      },
      {
        "account_id": "cash-account",
        "direction": "credit",
        "amount": 100
      }
    ]
  }' | python3 -m json.tool
echo ""

print_error_test "Transaction with empty entries array (should return 400)"
curl -s -X POST ${BASE_URL}/transactions \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Empty Entries",
    "entries": []
  }' | python3 -m json.tool
echo ""

print_error_test "Transaction with missing entries field (should return 400)"
curl -s -X POST ${BASE_URL}/transactions \
  -H "Content-Type: application/json" \
  -d '{
    "name": "No Entries"
  }' | python3 -m json.tool
echo ""

print_error_test "Transaction with negative amount (should return 400)"
curl -s -X POST ${BASE_URL}/transactions \
  -H "Content-Type: application/json" \
  -d '{
    "entries": [
      {
        "account_id": "cash-account",
        "direction": "debit",
        "amount": -100
      },
      {
        "account_id": "revenue-account",
        "direction": "credit",
        "amount": 100
      }
    ]
  }' | python3 -m json.tool
echo ""

print_error_test "Transaction with zero amount (should return 400)"
curl -s -X POST ${BASE_URL}/transactions \
  -H "Content-Type: application/json" \
  -d '{
    "entries": [
      {
        "account_id": "cash-account",
        "direction": "debit",
        "amount": 0
      },
      {
        "account_id": "revenue-account",
        "direction": "credit",
        "amount": 0
      }
    ]
  }' | python3 -m json.tool
echo ""

print_error_test "Transaction with invalid direction (should return 400)"
curl -s -X POST ${BASE_URL}/transactions \
  -H "Content-Type: application/json" \
  -d '{
    "entries": [
      {
        "account_id": "cash-account",
        "direction": "invalid",
        "amount": 100
      },
      {
        "account_id": "revenue-account",
        "direction": "credit",
        "amount": 100
      }
    ]
  }' | python3 -m json.tool
echo ""

print_error_test "Duplicate transaction ID (should return 409)"
curl -s -X POST ${BASE_URL}/transactions \
  -H "Content-Type: application/json" \
  -d '{
    "id": "txn-001",
    "entries": [
      {
        "account_id": "cash-account",
        "direction": "debit",
        "amount": 25
      },
      {
        "account_id": "revenue-account",
        "direction": "credit",
        "amount": 25
      }
    ]
  }' | python3 -m json.tool
echo ""

# ==========================================
# TRANSACTION RETRIEVAL TESTS
# ==========================================
print_section "GET /transactions/:id - Transaction Retrieval Tests"

print_test "Get existing transaction"
curl -s ${BASE_URL}/transactions/txn-001 | python3 -m json.tool
echo ""

print_error_test "Get non-existent transaction (should return 404)"
curl -s ${BASE_URL}/transactions/non-existent-txn | python3 -m json.tool
echo ""

# ==========================================
# LIST ALL TRANSACTIONS TESTS
# ==========================================
print_section "GET /transactions - List All Transactions Tests"

print_test "List all transactions"
curl -s ${BASE_URL}/transactions | python3 -m json.tool | head -30
echo ""

# ==========================================
# BALANCE VERIFICATION TESTS
# ==========================================
print_section "Balance Verification After Transactions"

print_test "Check cash account balance"
curl -s ${BASE_URL}/accounts/cash-account | python3 -m json.tool
echo ""

print_test "Check revenue account balance"
curl -s ${BASE_URL}/accounts/revenue-account | python3 -m json.tool
echo ""

print_test "Check expense account balance"
curl -s ${BASE_URL}/accounts/expense-account | python3 -m json.tool
echo ""

# ==========================================
# RATE LIMIT TESTS
# ==========================================
print_section "Rate Limit Tests (Should All Pass with Generous Limits)"

print_test "Testing rapid account creation (10 accounts in quick succession)"
echo "Creating 10 accounts rapidly..."
for i in {1..10}; do
    curl -s -o /dev/null -w "Account $i: %{http_code} " -X POST ${BASE_URL}/accounts \
        -H "Content-Type: application/json" \
        -d "{\"name\":\"Rate Test Account $i\",\"direction\":\"debit\"}"
done
echo -e "\n${GREEN}✓ All should return 201 (rate limit is 200/minute)${NC}"
echo ""

print_test "Testing rapid transaction creation (20 transactions in quick succession)"
echo "Creating test accounts for transactions..."
curl -s -o /dev/null -X POST ${BASE_URL}/accounts \
    -H "Content-Type: application/json" \
    -d '{"id":"rate-test-debit","name":"Rate Test Debit","direction":"debit"}'
curl -s -o /dev/null -X POST ${BASE_URL}/accounts \
    -H "Content-Type: application/json" \
    -d '{"id":"rate-test-credit","name":"Rate Test Credit","direction":"credit"}'

echo "Creating 20 transactions rapidly..."
for i in {1..20}; do
    curl -s -o /dev/null -w "Transaction $i: %{http_code} " -X POST ${BASE_URL}/transactions \
        -H "Content-Type: application/json" \
        -d "{\"name\":\"Rate Test Transaction $i\",\"entries\":[{\"account_id\":\"rate-test-debit\",\"direction\":\"debit\",\"amount\":10},{\"account_id\":\"rate-test-credit\",\"direction\":\"credit\",\"amount\":10}]}"
done
echo -e "\n${GREEN}✓ All should return 201 (rate limit is 500/minute)${NC}"
echo ""

# ==========================================
# 404 ENDPOINT TEST
# ==========================================
print_section "404 Not Found Tests"

print_error_test "Unknown endpoint (should return 404)"
curl -s ${BASE_URL}/unknown-endpoint | python3 -m json.tool
echo ""

print_error_test "Invalid method on valid endpoint (should return 404)"
curl -s -X DELETE ${BASE_URL}/accounts/acc-test-001 | python3 -m json.tool
echo ""

# ==========================================
# MALFORMED REQUEST TESTS
# ==========================================
print_section "Malformed Request Tests"

print_error_test "Empty body to POST /accounts"
curl -s -X POST ${BASE_URL}/accounts \
  -H "Content-Type: application/json" \
  -d '' | python3 -m json.tool 2>&1 | head -5
echo ""

print_error_test "Non-JSON content type"
curl -s -X POST ${BASE_URL}/accounts \
  -H "Content-Type: text/plain" \
  -d 'plain text' | python3 -m json.tool 2>&1 | head -5
echo ""

# ==========================================
# SUMMARY
# ==========================================
print_section "Testing Complete!"
echo -e "${GREEN}All manual tests executed.${NC}"
echo -e "${YELLOW}Review the output above for any failures.${NC}"
echo ""
echo "To verify account balances match expected values:"
echo "1. Cash account should reflect all transactions"
echo "2. Revenue account should have credits from sales"
echo "3. Expense account should have debits from expenses"
echo ""
echo "Remember: In double-entry accounting:"
echo "- Debit + Debit = Increase"
echo "- Credit + Credit = Increase"
echo "- Debit + Credit = Decrease (for debit accounts)"
echo "- Credit + Debit = Decrease (for credit accounts)"