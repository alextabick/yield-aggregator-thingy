#!/usr/bin/env node
/**
 * Start Ganache on port 7545 for local Aggregator development.
 *
 * By default this starts a fresh local chain with mock Compound/Aave contracts
 * (see migrations). Set FORK=1 to fork Ethereum mainnet instead.
 *
 * Optional env:
 *   ETH_RPC_URL  - Ethereum mainnet RPC used when FORK=1
 *   MNEMONIC     - wallet mnemonic (deterministic accounts when set)
 *   GANACHE_PORT - RPC port (default 7545)
 *   NETWORK_ID   - chain/network id (default 5777 for local)
 */
const { spawn } = require('child_process');
const path = require('path');

const port = process.env.GANACHE_PORT || '7545';
const networkId = process.env.NETWORK_ID || '5777';
const fork = process.env.FORK === '1' || process.env.FORK === 'true';
const rpcUrl = process.env.ETH_RPC_URL || 'https://ethereum.publicnode.com';

const ganacheBin = require.resolve('ganache/dist/node/cli.js');

const args = [
  ganacheBin,
  '--server.port', port,
  '--chain.networkId', fork ? '1' : networkId,
  '--chain.chainId', fork ? '1' : networkId,
  '--miner.blockGasLimit', '12000000',
  '--wallet.totalAccounts', '10',
  '--wallet.defaultBalance', '1000'
];

if (fork) {
  const join = '0x9759A6Ac90977b93B58547b4A71c78317f391A28';
  args.push('--fork.url', rpcUrl);
  args.push('--wallet.unlockedAccounts', join);
  console.log(`Starting Ganache on port ${port} (mainnet fork from ${rpcUrl})`);
  console.log('Note: Compound V2 / Aave V2 markets may be paused on latest mainnet.');
  console.log('Prefer the default local mock mode unless you fork an archive block.');
} else {
  console.log(`Starting local Ganache on port ${port} (network id ${networkId})`);
  console.log('Deploy mocks with: npm run migrate');
}

if (process.env.MNEMONIC) {
  args.push('--wallet.mnemonic', process.env.MNEMONIC);
}

const child = spawn(process.execPath, args, {
  stdio: 'inherit',
  cwd: path.resolve(__dirname, '..')
});

child.on('exit', (code) => process.exit(code == null ? 1 : code));
