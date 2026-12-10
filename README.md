# AlphaFi SDK for JavaScript

A comprehensive TypeScript/JavaScript SDK for interacting with the AlphaFi DeFi platform on Sui blockchain.
This SDK provides seamless integration with multiple DeFi protocols and strategies including lending,
LP farming, leveraged yield farming, and more.

## Features

- **Multi-Protocol Support**: Bluefin, Navi, Cetus, Bucket, AlphaLend, and AlphaFi protocols
- **Complete DeFi Suite**: Deposits, withdrawals, swaps, portfolio management, and reward claims
- **Advanced Strategies**: Lending, LP farming, leveraged yield farming (LYF), looping, and Alpha vaults
- **Portfolio Management**: Real-time portfolio tracking with aggregated metrics and alpha rewards
- **Token Swaps**: Integrated Cetus aggregator for optimal token routing
- **Type Safety**: Full TypeScript support with comprehensive type definitions
- **Options-Based API**: Consistent, easy-to-use interface across all methods
- **GraphQL-First Data Access**: SDK now initializes with network + optional GraphQL URL

## Installation

```bash
npm install @alphafi/alphafi-sdk
```

Requires **`@mysten/sui` `^2.31.2`** as a peer dependency and **Node ≥ 22.14**. The floor is set by
`@cetusprotocol/aggregator-sdk`, which pins an exact `@mysten/sui`; a second copy in your tree
breaks `Transaction` identity across the SDK boundary, so keep the resolution single
(`npm ls @mysten/sui`).

## v2.0.0 — Mysten Sui v2 / ESM-only (breaking)

- **`@mysten/sui` v2 peer dependency** (`^2.17.0`). Your app must provide it.
  Internally `SuiClient`/`getFullnodeUrl` were replaced with v2's
  `SuiJsonRpcClient`/`getJsonRpcFullnodeUrl` (from `@mysten/sui/jsonRpc`), and the
  v2 client/GraphQL constructors now take a `network` field.
- **ESM-only.** The CommonJS build (`dist/cjs`) and the `require` export were
  dropped — `require('@alphafi/alphafi-sdk')` no longer works. Import it from an
  ESM context or via a bundler.
- **Node ≥ 22.14** (required by `@mysten/sui` v2 and `@pythnetwork/pyth-sui-js`).

## Quick Start

```typescript
import { AlphaFiSDK } from '@alphafi/alphafi-sdk';

// Initialize the SDK
const sdk = new AlphaFiSDK({
  network: 'mainnet',
  // Optional override (defaults by network):
  // testnet -> https://graphql.testnet.sui.io/graphql
  // mainnet -> https://graphql.mainnet.sui.io/graphql
  graphqlUrl: process.env.SUI_GRAPHQL_URL,
});

const userAddress = 'your_sui_address_here';

// Get all available pools
const pools = await sdk.getPoolsData();
console.log('Available pools:', pools);

// Get user portfolio
const portfolio = await sdk.getUserPortfolio(userAddress);
console.log('Portfolio:', {
  netWorth: portfolio.netWorth.toString(),
  aggregatedApy: portfolio.aggregatedApy.toString(),
  alphaRewards: portfolio.alphaRewardsToClaim.toString(),
});

// Build an unsigned deposit transaction
const depositTx = await sdk.deposit({
  poolId: '0x...', // Pool ID
  address: userAddress,
  amount: 1000000000n, // 1 SUI in base units
  isAmountA: true, // For LP pools: which token this amount represents
});
// Sign & execute with your wallet / signer integration
// (example shown for shape only)
// await signerClient.signAndExecuteTransaction({ transaction: depositTx, signer });

// Build an unsigned withdraw transaction
const withdrawTx = await sdk.withdraw({
  poolId: '0x...',
  address: userAddress,
  amount: '500000000', // Amount to withdraw
  withdrawMax: false, // Set to true to withdraw entire position
});

// Claim all rewards (builds unsigned transaction)
const claimTx = await sdk.claim({
  address: userAddress,
});
```

> **How transactions work**: `deposit`, `withdraw`, `zapDeposit`, swaps, and reward helpers return
> **unsigned** `Transaction` objects from `@mysten/sui/transactions`. You must sign and execute them
> with your wallet or client of choice.
>
> **Amounts & precision**:
>
> - Deposits and zap inputs use `bigint` in base units (`1000000000n` = 1 SUI).
> - Withdraw inputs and most quotes use `string` for flexibility across strategies.
> - Responses return `Decimal` instances (from `decimal.js`) to avoid floating-point errors.

## Supported Protocols

### Bluefin Protocol

- **Pool Types**: SUI-USDC, USDT-USDC, STSUI-SUI, and more
- **Strategies**: Regular liquidity pools, autobalance pools, fungible pools
- **Special Features**: Support for different tick ranges (175, zero-zero)

### Navi Protocol

- **Pool Types**: Single-asset pools (SUI, USDC, USDT, etc.)
- **Strategies**: Regular lending, looping strategies
- **Special Features**: Support for NAVI-LOOP pools with supply/borrow mechanics
- **Package Linkage**: NAVI-LOOP deposit/withdraw transactions include a call to the latest Cetus CLMM package (`CETUS_CLMM_LATEST_PACKAGE_ID` in `src/utils/constants.ts`, update it when Cetus upgrades), so reward swaps keep working after Cetus raises its minimum package version

### Cetus Protocol

- **Pool Types**: CETUS-SUI, ALPHA-SUI, and other trading pairs
- **Strategies**: Concentrated liquidity with tick-based ranges
- **Special Features**: Support for different pool configurations

### Bucket Protocol

- **Pool Types**: BUCK token pools
- **Strategies**: Single-asset staking
- **Special Features**: Simple deposit/withdraw mechanics

### AlphaLend Protocol

- **Pool Types**: SUI-STSUI looping, single-loop pools (TBTC, SUIBTC, XAUM)
- **Strategies**: Looping strategies, single-asset looping
- **Special Features**: Advanced lending strategies with leverage

## API Reference

### AlphaFiSDK Class

#### Constructor

```typescript
new AlphaFiSDK(config: AlphaFiSDKConfig)
```

#### Configuration Interface

```typescript
import type { Network } from '@alphafi/alphalend-sdk';

interface AlphaFiSDKConfig {
  network: Network; // Target network
  graphqlUrl?: string; // Optional GraphQL endpoint override
  apiBaseUrl?: string; // Optional AlphaFi API base URL override
}
```

#### Migration from Previous Initialization

If you were previously passing `suiClient` to `AlphaFiSDK`, migrate to `network` + optional
`graphqlUrl`:

```typescript
// Old
const sdk = new AlphaFiSDK({
  suiClient,
  network: 'mainnet',
});

// New
const sdk = new AlphaFiSDK({
  network: 'mainnet',
  graphqlUrl: process.env.SUI_GRAPHQL_URL, // optional
});
```

Under the hood, strategies now use a shared context-level AlphaLend client and resolve AlphaLend
constants from the active SDK network instead of hardcoded mainnet assumptions.

#### Core Methods

##### getPoolsData(strategiesType?: StrategyType[]): Promise\<Map\<string, PoolData>>

Get comprehensive data for all available DeFi pools.

```typescript
const pools = await sdk.getPoolsData(['Lending', 'Lp']); // Filter by strategy types
const allPools = await sdk.getPoolsData(); // Get all pools
```

##### getSinglePoolData(poolId: string): Promise\<PoolData>

Get data for a single pool.

```typescript
const poolData = await sdk.getSinglePoolData('0x...'); // Get data for specific pool
```

##### getUserSinglePoolBalance(address: string, poolId: string): Promise\<PoolBalance>

Get balance for a single pool.

```typescript
const balance = await sdk.getUserSinglePoolBalance(userAddress, '0x...');
```

##### autobalanceLpPendingRewardAmount(userAddress: string, poolId: string): Promise\<UserAutoBalanceRewardAmounts>

Get the user's pending non-ALPHA rewards for an `AutobalanceLp` pool. Returns a map of reward coin type
(with `0x` prefix) to pending amount as a decimal string. Throws if `poolId` does not correspond to an
`AutobalanceLp` pool.

```typescript
interface UserAutoBalanceRewardAmounts {
  [coinType: string]: string; // reward coin type (0x-prefixed) -> pending amount (decimal string)
}

const rewards = await sdk.autobalanceLpPendingRewardAmount(userAddress, '0x...');
// e.g. { '0x2::sui::SUI': '0.0123', '0x...::deep::DEEP': '4.56' }
```

##### getUserPortfolio(address: string, strategiesType?: StrategyType[]): Promise\<UserPortfolioData>

Get complete portfolio summary for a user address.

```typescript
const portfolio = await sdk.getUserPortfolio(userAddress);
console.log({
  netWorth: portfolio.netWorth.toString(),
  aggregatedApy: portfolio.aggregatedApy.toString(),
  alphaRewards: portfolio.alphaRewardsToClaim.toString(),
  poolBalances: portfolio.poolBalances,
});
```

#### Transaction Methods

##### deposit(options: DepositOptions): Promise\<Transaction>

Build an **unsigned** transaction to deposit assets into a DeFi pool.

```typescript
interface DepositOptions {
  poolId: string; // Unique pool identifier
  address: string; // User's wallet address
  amount: bigint; // Amount in base units
  isAmountA?: boolean; // For LP pools: which token this amount represents
}
```

##### withdraw(options: WithdrawOptions): Promise\<Transaction>

Build an **unsigned** transaction to withdraw assets from a DeFi pool.

```typescript
interface WithdrawOptions {
  poolId: string; // Unique pool identifier
  address: string; // User's wallet address
  amount: string; // Amount to withdraw (ignored if withdrawMax is true)
  isAmountA?: boolean; // For LP pools: specify withdrawal in terms of token A
  withdrawMax: boolean; // If true, withdraw entire position
}
```

##### estimateLpAmounts(options: EstimateLpAmountsOptions): Promise\<[string, string]>

Calculate required token amounts for balanced LP deposits.

```typescript
interface EstimateLpAmountsOptions {
  poolId: string; // LP pool identifier
  amount: string; // Input token amount
  isAmountA: boolean; // True if amount refers to token A
}
```

##### claim(options: ClaimOptions): Promise\<Transaction>

Build an **unsigned** transaction to claim accumulated rewards (all pools or a specific pool).

```typescript
interface ClaimOptions {
  address: string; // User's wallet address
  poolId?: string; // Optional: specific pool ID
}
```

#### dev-testing

replace the code in fetchPoolLabelsByIds with the below code block to test transactions with testing pools.

```typescript
const { TEST_POOLS } = await import('../utils/testing-pools.js');
for (const pool of TEST_POOLS) {
  poolLabels.set(pool.poolId, pool);
}
```

##### vote(voteIndex: number, proposalId: string): Promise\<Transaction | undefined>

Build an **unsigned** transaction to vote on a governance proposal.

```typescript
// voteIndex: The index of the vote to cast (e.g. 0 = Against, 1 = For, etc.)
// proposalId: The object ID of the proposal to vote on
const voteTx = await sdk.vote(1, '0x...'); // Vote "For" on proposal 0x...
// Sign & execute with your wallet / client
```

Returns `undefined` if `voteIndex` is undefined (and logs an error).
Otherwise returns a `Transaction` ready for signing and execution.

#### Alpha Token Methods

##### initiateWithdrawAlpha(options: WithdrawOptions): Promise\<Transaction>

Initiate ALPHA token withdrawal (creates withdrawal ticket).

##### claimWithdrawAlpha(options: ClaimWithdrawAlphaOptions): Promise\<Transaction>

Complete ALPHA token withdrawal using previously created ticket.

```typescript
interface ClaimWithdrawAlphaOptions {
  ticketId: string; // Withdrawal ticket ID
  address: string; // User's wallet address
}
```

##### claimAirdrop(options: ClaimAirdropOptions): Promise\<Transaction>

Claim available airdrop tokens.

```typescript
interface ClaimAirdropOptions {
  address: string; // User's wallet address
  transferToWallet: boolean; // Whether to transfer directly to wallet
}
```

#### Zap Deposit Methods

##### zapDepositQuote(options: ZapDepositQuoteOptions): Promise\<[string, string] | undefined>

Get quote for zap deposit operation (single token to LP).

```typescript
interface ZapDepositQuoteOptions {
  poolId: string; // LP pool identifier
  inputCoinAmount: bigint; // Input token amount in base units
  isInputA: boolean; // True if input token is token A
  slippage: number; // Max slippage (e.g., 0.005 = 0.5%)
}
```

##### zapDeposit(options: ZapDepositOptions): Promise\<Transaction | undefined>

Execute zap deposit: convert single token to balanced LP position.

```typescript
interface ZapDepositOptions {
  poolId: string; // LP pool identifier
  inputCoinAmount: bigint; // Input token amount in base units
  isInputA: boolean; // True if input token is token A
  address: string; // User's wallet address
  slippage: number; // Max slippage (e.g., 0.005 = 0.5%)
}
```

#### Token Swap Methods

##### getCetusSwapQuote(options: CetusSwapQuoteOptions): Promise\<RouterDataV3 | undefined>

Get quote for token swap via Cetus aggregator.

```typescript
interface CetusSwapQuoteOptions {
  from: string; // Source token type/address
  target: string; // Destination token type/address
  amount: string; // Amount to swap in source token units
  byAmountIn: boolean; // True to fix input amount, false to fix output
}
```

##### cetusSwapTxb(options: CetusSwapOptions): Promise\<Transaction>

Execute token swap using Cetus aggregator.

```typescript
interface CetusSwapOptions {
  router: RouterDataV3; // Router data from getCetusSwapQuote
  slippage: number; // Max slippage (e.g., 0.01 = 1%)
}
```

## Supported Strategies

The SDK supports multiple DeFi strategies across various protocols:

### Strategy Types

- **Lending**: Single-asset yield farming on protocols like Navi and Bucket
- **Lp**: Liquidity provision on AMMs like Cetus and Bluefin
- **Lyf** (Leveraged Yield Farming): Amplified returns with borrowed capital
- **AutobalanceLp**: Self-rebalancing liquidity positions
- **AlphaVault**: Optimized staking for ALPHA tokens
- **Looping**: Leveraged single-asset positions with recursive borrowing
- **SingleAssetLooping**: Single-token leverage strategies
- **FungibleLp**: Fungible liquidity tokens for easy transfer
- **SlushLending**: Slush protocol lending integration

### Pool Discovery

Use the SDK methods to discover available pools:

```typescript
// Get all pools
const allPools = await sdk.getPoolsData();

// Filter by strategy type
const lendingPools = await sdk.getPoolsData(['Lending']);
const lpPools = await sdk.getPoolsData(['Lp', 'AutobalanceLp']);

// Explore pool details
for (const [poolId, poolData] of allPools) {
  console.log(`${poolData.poolName} (${poolId})`, {
    apy: poolData.apr.apy.toString(),
    tvl: poolData.tvl, // contains alphafi and parent TVL; see types section
  });
}
```

### SDK Initialization

```typescript
import { AlphaFiSDK } from '@alphafi/alphafi-sdk';

const sdk = new AlphaFiSDK({
  network: (process.env.NETWORK as any) || 'mainnet',
  graphqlUrl: process.env.SUI_GRAPHQL_URL, // optional
  apiBaseUrl: process.env.ALPHAFI_API_URL, // optional
});

const userAddress = process.env.USER_ADDRESS;
```

## Data Types

### Key Response Types

```typescript
type AprData = {
  baseApr: Decimal;
  alphaMiningApr: Decimal;
  apy: Decimal;
  lastAutocompounded: Date;
};

type SingleTvl = { tokenAmount: Decimal; usdValue: Decimal };
type DoubleTvl = { tokenAmountA: Decimal; tokenAmountB: Decimal; usdValue: Decimal };
type TvlData =
  | { alphafi: SingleTvl; parent: SingleTvl }
  | { alphafi: DoubleTvl; parent: DoubleTvl };

type PoolData =
  | {
      poolId: string;
      poolName: string;
      apr: AprData;
      tvl: TvlData;
      lpBreakdown: { token1Amount: Decimal; token2Amount: Decimal; totalLiquidity: Decimal };
      parentLpBreakdown: { token1Amount: Decimal; token2Amount: Decimal; totalLiquidity: Decimal };
      currentLPPoolPrice: Decimal;
      positionRange: { lowerPrice: Decimal; upperPrice: Decimal };
    }
  | {
      poolId: string;
      poolName: string;
      apr: AprData;
      tvl: TvlData;
    };

type PoolBalance =
  | { tokenAAmount: Decimal; tokenBAmount: Decimal; usdValue: Decimal }
  | { tokenAmount: Decimal; usdValue: Decimal }
  | {
      stakedAlphaAmount: Decimal;
      stakedAlphaUsdValue: Decimal;
      pendingDeposits: Decimal;
      withdrawals: {
        ticketId: string;
        alphaAmount: string;
        status: number; // 0 pending, 1 accepted, 2 claimable
        withdrawalEtaTimestamp: number;
      }[];
      claimableAirdrop: Decimal;
      totalAirdropClaimed: Decimal;
    };

type UserPortfolioData = {
  netWorth: Decimal;
  aggregatedApy: Decimal;
  alphaRewardsToClaim: Decimal;
  poolBalances: Map<string, PoolBalance>;
};

type StrategyType =
  | 'Lending'
  | 'Lp'
  | 'Lyf'
  | 'AutobalanceLp'
  | 'AlphaVault'
  | 'Looping'
  | 'SingleAssetLooping'
  | 'FungibleLp'
  | 'SlushLending';
```

### Security Guidelines

- **Never commit your `.env` file** to version control
- **Store private keys securely** and never expose them in client-side code
- **Use environment variables** for sensitive configuration
- **Always test on testnet first** before mainnet deployment
- **Verify pool IDs and amounts** before executing transactions
- **Check transaction gas estimates** before submission
- **Implement proper error handling** for all SDK calls
- **Use appropriate slippage settings** for swaps (typically 0.5-2%)

## Support

For issues, questions, or contributions, please refer to the project repository or contact the AlphaFi team.
