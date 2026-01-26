/**
 * Money utilities for handling financial amounts
 * All amounts are stored as integers (cents) to avoid floating point errors
 */

/**
 * Convert dollars (decimal) to cents (integer)
 * @param dollars - Amount in dollars (e.g., 10.50)
 * @returns Amount in cents (e.g., 1050)
 */
export function dollarsToCents(dollars: number): number {
  return Math.round(dollars * 100);
}

/**
 * Convert cents (integer) to dollars (decimal) for display
 * @param cents - Amount in cents (e.g., 1050)
 * @returns Amount in dollars (e.g., 10.50)
 */
export function centsToDollars(cents: number): number {
  return cents / 100;
}

/**
 * Format cents as a dollar string for display
 * @param cents - Amount in cents
 * @returns Formatted dollar string (e.g., "$10.50")
 */
export function formatMoney(cents: number): string {
  const dollars = centsToDollars(cents);
  return `$${dollars.toFixed(2)}`;
}

/**
 * Parse a string or number input to cents
 * Handles both dollar amounts (10.50) and cent amounts (1050)
 * @param input - Input value (string or number)
 * @param isInCents - Whether the input is already in cents (default: false)
 * @returns Amount in cents
 */
export function parseMoneyInput(input: string | number, isInCents = false): number {
  const numValue = typeof input === 'string' ? parseFloat(input) : input;

  if (isNaN(numValue)) {
    throw new Error(`Invalid money value: ${input}`);
  }

  return isInCents ? Math.round(numValue) : dollarsToCents(numValue);
}

/**
 * Validate that an amount is a valid money value (non-negative integer)
 * @param cents - Amount in cents
 * @returns True if valid
 */
export function isValidMoneyAmount(cents: number): boolean {
  return Number.isInteger(cents) && cents >= 0;
}

/**
 * Add two money amounts safely
 * @param a - First amount in cents
 * @param b - Second amount in cents
 * @returns Sum in cents
 */
export function addMoney(a: number, b: number): number {
  if (!Number.isInteger(a) || !Number.isInteger(b)) {
    throw new Error('Money amounts must be integers (cents)');
  }
  return a + b;
}

/**
 * Subtract two money amounts safely
 * @param a - First amount in cents
 * @param b - Second amount in cents
 * @returns Difference in cents
 */
export function subtractMoney(a: number, b: number): number {
  if (!Number.isInteger(a) || !Number.isInteger(b)) {
    throw new Error('Money amounts must be integers (cents)');
  }
  return a - b;
}