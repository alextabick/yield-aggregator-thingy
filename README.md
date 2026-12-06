# Defi Yield Aggregator

Deposit DAI into a smart contract that compares Compound-style and Aave-style rates, parks funds in the higher one, and lets you rebalance or withdraw.

**Note:** Live Compound V2 / Aave V2 markets on current Ethereum mainnet are paused or deprecated. This project now deploys **local mock protocols** by default so deposit / rebalance / withdraw work end-to-end without Infura or an archive node.

## Technology Stack & Tools

- Solidity (smart contracts + local mocks)
- Javascript (React & tests)
- [Web3](https://web3js.readthedocs.io/en/v1.5.2/)
- [Truffle](https://archive.trufflesuite.com/docs/truffle/)
- [Ganache](https://github.com/trufflesuite/ganache)
- [MetaMask](https://metamask.io/)
- OpenZeppelin SafeMath

## Requirements

- Node.js **v16+** (v18 or v20 LTS recommended)
- MetaMask browser extension

## Setting Up

### 1. Install dependencies

```bash
npm install
```

### 2. Start local Ganache

```bash
npm run ganache
```

This starts a local chain on `http://127.0.0.1:7545` with network / chain id `5777`.

### 3. Migrate (deploys mocks + Aggregator)

```bash
npm run migrate
```

Migration also mints **10,000 mock DAI** to the first Ganache account.

### 4. (Optional) Mint more DAI

```bash
npm run mint-dai
```

### 5. Connect MetaMask

1. Add network:
   - RPC URL: `http://127.0.0.1:7545`
   - Chain ID: `5777`
   - Currency: `ETH`
2. Import the first private key printed by Ganache.
3. After restarting Ganache, use MetaMask → Settings → Advanced → **Reset account**.

### 6. Run the frontend

```bash
npm start
```

### 7. Run contract tests

With Ganache running:

```bash
npm run test:contracts
```

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run ganache` | Local chain (mocks) |
| `FORK=1 npm run ganache` | Optional mainnet fork (legacy; markets may be paused) |
| `npm run migrate` | Compile + deploy |
| `npm run mint-dai` | Mint mock DAI to account 0 |
| `npm run test:contracts` | Truffle tests |
| `npm start` / `npm run build` | React app (OpenSSL legacy provider set for Node 17+) |

## How the mocks work

- **MockDAI** — mintable ERC20
- **MockCDAI** — Compound-like mint/redeem + `supplyRatePerBlock` (default ~3% APY)
- **MockAaveLendingPool** + **MockAToken** — Aave-like deposit/withdraw + liquidity rate (default ~2% APY)

`Aggregator` takes these addresses in its constructor. The UI reads `dai()`, `cDai()`, and `aaveLendingPool()` from the deployed contract, so it stays in sync with migrations.

## Potential Errors

```
Aggregator smart contract not detected on network ...
```

MetaMask is not on the Ganache network, or migrations have not been run. Use chain id `5777` and `npm run migrate`.

```
error:0308010C:digital envelope routines::unsupported
```

Node 17+ needs the OpenSSL legacy provider. The npm scripts already set `NODE_OPTIONS=--openssl-legacy-provider`.

```
the tx doesn't have the correct nonce...
```

Reset the MetaMask account after restarting Ganache.
