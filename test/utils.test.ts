import { describe, it, expect, vi } from 'vitest';
import { trial, inputAddress, inputNumber } from '../src/utils';

describe('utils', () => {
  describe('inputAddress validation', () => {
    it('should validate valid Ethereum addresses', async () => {
      const validAddress = '0x742d35Cc6673C36C99b5F88266EA36B32d3f1d0c';
      const mockValidate = trial((value) => {
        return /^0x[a-fA-F0-9]{40}$/.test(value);
      }, 'Invalid address');
      
      const result = await mockValidate(validAddress);
      expect(result).toBe(true);
    });

    it('should reject invalid addresses', async () => {
      const invalidAddress = '0xinvalid';
      
      const mockValidate = trial((value) => {
        return /^0x[a-fA-F0-9]{40}$/.test(value);
      }, 'Invalid address');
      
      const result = await mockValidate(invalidAddress);
      expect(result).toBe('Invalid address');
    });
  });
});