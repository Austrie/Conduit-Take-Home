/**
 * Tests for money utility functions
 */

import {
  dollarsToCents,
  centsToDollars,
  formatMoney,
  parseMoneyInput,
  isValidMoneyAmount,
  addMoney,
  subtractMoney
} from '../utils/money';

describe('Money Utilities', () => {
  describe('dollarsToCents', () => {
    it('should convert dollars to cents correctly', () => {
      expect(dollarsToCents(10.50)).toBe(1050);
      expect(dollarsToCents(100)).toBe(10000);
      expect(dollarsToCents(0.01)).toBe(1);
      expect(dollarsToCents(0)).toBe(0);
    });

    it('should round to nearest cent', () => {
      expect(dollarsToCents(10.555)).toBe(1056); // Rounds up
      expect(dollarsToCents(10.554)).toBe(1055); // Rounds down
      expect(dollarsToCents(10.125)).toBe(1013); // Banker's rounding
    });

    it('should handle negative amounts', () => {
      expect(dollarsToCents(-10.50)).toBe(-1050);
    });
  });

  describe('centsToDollars', () => {
    it('should convert cents to dollars correctly', () => {
      expect(centsToDollars(1050)).toBe(10.50);
      expect(centsToDollars(10000)).toBe(100);
      expect(centsToDollars(1)).toBe(0.01);
      expect(centsToDollars(0)).toBe(0);
    });

    it('should handle negative amounts', () => {
      expect(centsToDollars(-1050)).toBe(-10.50);
    });
  });

  describe('formatMoney', () => {
    it('should format cents as dollar string', () => {
      expect(formatMoney(1050)).toBe('$10.50');
      expect(formatMoney(10000)).toBe('$100.00');
      expect(formatMoney(1)).toBe('$0.01');
      expect(formatMoney(0)).toBe('$0.00');
    });

    it('should handle negative amounts', () => {
      expect(formatMoney(-1050)).toBe('$-10.50');
    });

    it('should always show two decimal places', () => {
      expect(formatMoney(100)).toBe('$1.00');
      expect(formatMoney(10)).toBe('$0.10');
    });
  });

  describe('parseMoneyInput', () => {
    it('should parse dollar amounts correctly', () => {
      expect(parseMoneyInput('10.50')).toBe(1050);
      expect(parseMoneyInput(10.50)).toBe(1050);
      expect(parseMoneyInput('100')).toBe(10000);
      expect(parseMoneyInput(100)).toBe(10000);
    });

    it('should parse cent amounts when specified', () => {
      expect(parseMoneyInput('1050', true)).toBe(1050);
      expect(parseMoneyInput(1050, true)).toBe(1050);
    });

    it('should round fractional cents', () => {
      expect(parseMoneyInput('10.555')).toBe(1056);
      expect(parseMoneyInput(10.555)).toBe(1056);
      expect(parseMoneyInput('1050.5', true)).toBe(1051);
    });

    it('should throw error for invalid input', () => {
      expect(() => parseMoneyInput('not-a-number')).toThrow('Invalid money value');
      expect(() => parseMoneyInput('abc')).toThrow('Invalid money value');
      expect(() => parseMoneyInput('')).toThrow('Invalid money value');
    });

    it('should handle negative values', () => {
      expect(parseMoneyInput('-10.50')).toBe(-1050);
      expect(parseMoneyInput(-10.50)).toBe(-1050);
    });
  });

  describe('isValidMoneyAmount', () => {
    it('should validate integer cent amounts', () => {
      expect(isValidMoneyAmount(1050)).toBe(true);
      expect(isValidMoneyAmount(0)).toBe(true);
      expect(isValidMoneyAmount(1)).toBe(true);
    });

    it('should reject non-integer amounts', () => {
      expect(isValidMoneyAmount(10.50)).toBe(false);
      expect(isValidMoneyAmount(0.01)).toBe(false);
    });

    it('should reject negative amounts', () => {
      expect(isValidMoneyAmount(-1050)).toBe(false);
      expect(isValidMoneyAmount(-1)).toBe(false);
    });

    it('should reject NaN and Infinity', () => {
      expect(isValidMoneyAmount(NaN)).toBe(false);
      expect(isValidMoneyAmount(Infinity)).toBe(false);
      expect(isValidMoneyAmount(-Infinity)).toBe(false);
    });
  });

  describe('addMoney', () => {
    it('should add money amounts safely', () => {
      expect(addMoney(1050, 500)).toBe(1550);
      expect(addMoney(0, 100)).toBe(100);
      expect(addMoney(100, 0)).toBe(100);
    });

    it('should handle large amounts', () => {
      const large1 = 900000000000; // 900 billion cents
      const large2 = 100000000000; // 100 billion cents
      expect(addMoney(large1, large2)).toBe(1000000000000);
    });

    it('should throw error for non-integer amounts', () => {
      expect(() => addMoney(10.5, 5)).toThrow('Money amounts must be integers');
      expect(() => addMoney(10, 5.5)).toThrow('Money amounts must be integers');
    });

    it('should handle negative amounts', () => {
      // The actual implementation doesn't check for negative
      expect(addMoney(-10, 5)).toBe(-5);
      expect(addMoney(10, -5)).toBe(5);
    });
  });

  describe('subtractMoney', () => {
    it('should subtract money amounts safely', () => {
      expect(subtractMoney(1550, 500)).toBe(1050);
      expect(subtractMoney(100, 0)).toBe(100);
      expect(subtractMoney(100, 100)).toBe(0);
    });

    it('should allow result to be zero', () => {
      expect(subtractMoney(100, 100)).toBe(0);
    });

    it('should allow negative result', () => {
      // The actual implementation doesn't prevent negative results
      expect(subtractMoney(100, 200)).toBe(-100);
    });

    it('should throw error for non-integer amounts', () => {
      expect(() => subtractMoney(10.5, 5)).toThrow('Money amounts must be integers');
      expect(() => subtractMoney(10, 5.5)).toThrow('Money amounts must be integers');
    });

    it('should handle negative input amounts', () => {
      // The actual implementation doesn't check for negative inputs
      expect(subtractMoney(-10, 5)).toBe(-15);
      expect(subtractMoney(10, -5)).toBe(15);
    });
  });

});