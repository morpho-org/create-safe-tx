import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync, existsSync, unlinkSync } from 'fs';
import { ZeroAddress } from 'ethers';
import { TransactionType, OperationType } from 'ethers-multisend';
import { createSafeTx } from '../src/scripts';
import { input, select } from '@inquirer/prompts';
import { spawnSync } from 'child_process';

// Mock the interactive prompts
vi.mock('@inquirer/prompts', () => ({
  input: vi.fn(),
  select: vi.fn(),
}));

// Mock child_process for cast commands
vi.mock('child_process', () => ({
  spawnSync: vi.fn(),
}));

describe('scripts', () => {
  beforeEach(() => {
    // Clean up any existing tx.json file
    if (existsSync('tx.json')) {
      unlinkSync('tx.json');
    }
  });

  afterEach(() => {
    // Clean up test files
    if (existsSync('tx.json')) {
      unlinkSync('tx.json');
    }
    vi.restoreAllMocks();
  });

  describe('createSafeTx', () => {
    it('should create a single raw transaction and output correct JSON structure', async () => {

      // Mock the prompts for a single raw transaction
      vi.mocked(input)
        .mockResolvedValueOnce('1') // number of transactions
        .mockResolvedValueOnce('0x0000000000000000000000000000000000000000') // gas token (ETH)
        .mockResolvedValueOnce('0x742d35Cc6673C36C99b5F88266EA36B32d3f1d0c') // target address
        .mockResolvedValueOnce('0x1234') // calldata
        .mockResolvedValueOnce('0'); // value

      vi.mocked(select)
        .mockResolvedValueOnce(TransactionType.raw); // transaction type

      // Execute the function
      await createSafeTx('https://eth-mainnet.example.com');

      // Verify tx.json was created
      expect(existsSync('tx.json')).toBe(true);

      // Read and parse the generated transaction
      const txContent = readFileSync('tx.json', 'utf-8');
      const tx = JSON.parse(txContent);

      // Verify the transaction structure
      expect(tx).toMatchObject({
        to: '0x742d35Cc6673C36C99b5F88266EA36B32d3f1d0c',
        data: '0x1234',
        value: '0x00',
        operation: 0,
        safeTxGas: 0,
        baseGas: 0,
        gasPrice: 0,
        gasToken: '0x0000000000000000000000000000000000000000',
        refundReceiver: ZeroAddress,
      });
    });

    it('should create a contract call transaction with proper calldata encoding', async () => {

      // Mock cast command for calldata encoding
      vi.mocked(spawnSync)
        .mockReturnValueOnce({
          stdout: Buffer.from('0xa9059cbb000000000000000000000000742d35cc6673c36c99b5f88266ea36b32d3f1d0c0000000000000000000000000000000000000000000000000de0b6b3a7640000'),
          stderr: Buffer.from(''),
        } as any)
        .mockReturnValue({
          stdout: Buffer.from('0x20'),
          stderr: Buffer.from(''),
        } as any);

      // Mock the prompts for a contract call transaction
      vi.mocked(input)
        .mockResolvedValueOnce('1') // number of transactions
        .mockResolvedValueOnce('0x0000000000000000000000000000000000000000') // gas token
        .mockResolvedValueOnce('0xA0b86a33E6417c8f4a3F11a12345') // contract address
        .mockResolvedValueOnce('transfer(address,uint256)') // function signature
        .mockResolvedValueOnce('0x742d35Cc6673C36C99b5F88266EA36B32d3f1d0c') // recipient parameter
        .mockResolvedValueOnce('1000000000000000000') // amount parameter
        .mockResolvedValueOnce('0'); // ETH value

      vi.mocked(select)
        .mockResolvedValueOnce(TransactionType.callContract) // transaction type
        .mockResolvedValueOnce('Call'); // operation type

      // Execute the function
      await createSafeTx('https://eth-mainnet.example.com');

      // Verify the transaction file was created and contains encoded calldata
      expect(existsSync('tx.json')).toBe(true);

      const txContent = readFileSync('tx.json', 'utf-8');
      const tx = JSON.parse(txContent);

      expect(tx).toMatchObject({
        to: '0xA0b86a33E6417c8f4a3F11a12345',
        data: '0xa9059cbb000000000000000000000000742d35cc6673c36c99b5f88266ea36b32d3f1d0c0000000000000000000000000000000000000000000000000de0b6b3a7640000',
        value: '0',
        operation: OperationType.Call,
      });
    });

    it('should handle multiple transactions with multisend encoding', async () => {

      // Mock the prompts for multiple raw transactions
      vi.mocked(input)
        .mockResolvedValueOnce('2') // number of transactions
        .mockResolvedValueOnce('0x0000000000000000000000000000000000000000') // gas token
        // First transaction
        .mockResolvedValueOnce('0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48')
        .mockResolvedValueOnce('0x1234')
        .mockResolvedValueOnce('0')
        // Second transaction
        .mockResolvedValueOnce('0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48')
        .mockResolvedValueOnce('0x1234')
        .mockResolvedValueOnce('0'); // ETH value

      vi.mocked(select)
        .mockResolvedValueOnce(TransactionType.raw) // first transaction type
        .mockResolvedValueOnce(TransactionType.raw) // second transaction type
        .mockResolvedValueOnce(false); // not zkSync

      await createSafeTx('https://eth-mainnet.example.com');

      expect(existsSync('tx.json')).toBe(true);

      const txContent = readFileSync('tx.json', 'utf-8');
      const tx = JSON.parse(txContent);

      // For multiple transactions, it should use multisend
      // The exact encoded data will depend on ethers-multisend library
      expect(tx.to).toBeDefined();
      expect(tx.data).toBeDefined();
      expect(tx.operation).toBe(1);
    });

    it('should use zkSync call-only multisend address for zkSync transactions like approve+supply', async () => {

      // Mock all cast commands to return valid hex values
      vi.mocked(spawnSync).mockReturnValue({
        stdout: Buffer.from('0x1234'),
        stderr: Buffer.from(''),
      } as any);

      // Mock the prompts for zkSync approve+supply transactions
      vi.mocked(input)
        .mockResolvedValueOnce('2') // number of transactions
        .mockResolvedValueOnce('0x0000000000000000000000000000000000000000') // gas token
        // First transaction (approve)
        .mockResolvedValueOnce('0x5A7d6b2F92C77FAD6CCaBd7EE0624E64907Eaf3E') // contract address
        .mockResolvedValueOnce('approve(address,uint256)') // function signature
        .mockResolvedValueOnce('0x78e30497a3c7527d953c6B1E3541b021A98Ac43c') // spender
        .mockResolvedValueOnce('50000000000000000000') // amount
        .mockResolvedValueOnce('0') // value
        // Second transaction (supply)
        .mockResolvedValueOnce('0x78e30497a3c7527d953c6B1E3541b021A98Ac43c') // contract address
        .mockResolvedValueOnce('supply(address,uint256,address,uint16)') // function signature
        .mockResolvedValueOnce('0x5A7d6b2F92C77FAD6CCaBd7EE0624E64907Eaf3E') // asset
        .mockResolvedValueOnce('50000000000000000000') // amount
        .mockResolvedValueOnce('0x9467919138E36f0252886519f34a0f8016dDb3a3') // onBehalfOf
        .mockResolvedValueOnce('0') // referralCode
        .mockResolvedValueOnce('0'); // ETH value

      vi.mocked(select)
        .mockResolvedValueOnce(TransactionType.callContract) // first transaction type
        .mockResolvedValueOnce('Call') // operation type
        .mockResolvedValueOnce(TransactionType.callContract) // second transaction type
        .mockResolvedValueOnce('Call') // operation type
        .mockResolvedValueOnce(true); // is zkSync

      await createSafeTx('https://mainnet.era.zksync.io');

      expect(existsSync('tx.json')).toBe(true);

      const txContent = readFileSync('tx.json', 'utf-8');
      const tx = JSON.parse(txContent);

      // Should use zkSync call-only multisend address (no delegate calls)
      expect(tx.to).toBe('0x0408EF011960d02349d50286D20531229BCef773');
      expect(tx.operation).toBe(1); // However it's a batch of transactions, so the the main tx operation is a delegatecall
    });
  });
});