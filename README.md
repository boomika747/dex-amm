# Sample Hardhat Project

This project demonstrates a basic Hardhat use case. It comes with a sample contract, a test for that contract, and a script that deploys that contract.

Try running some of the following tasks:

```shell
npx hardhat help
npx hardhat test
REPORT_GAS=true npx hardhat test
npx hardhat node
npx hardhat run scripts/deploy.js
```

# DEX AMM Project

## Overview

This project implements a simplified **Decentralized Exchange (DEX)** based on the
**Automated Market Maker (AMM)** model, inspired by Uniswap V2.

The DEX allows users to:
- Add liquidity to a token pair
- Remove liquidity using LP shares
- Swap between two ERC-20 tokens
- Earn trading fees as liquidity providers

The system is fully decentralized, non-custodial, and runs entirely on smart contracts.

---

## Features

- Initial and subsequent liquidity provision
- Liquidity removal with proportional share calculation
- Token swaps using the constant product formula (x × y = k)
- 0.3% trading fee retained in the pool
- Automatic fee distribution to liquidity providers
- Event emission for all major actions
- Comprehensive test coverage (25+ test cases)
- Dockerized environment for evaluation safety

---

## Architecture

### Smart Contracts

- **DEX.sol**
  - Core AMM logic
  - Manages reserves, swaps, liquidity, and fees
- **MockERC20.sol**
  - ERC-20 token used for testing
  - Allows minting tokens for test accounts

### Key State Variables

- `reserveA`, `reserveB` – token reserves
- `totalLiquidity` – total LP shares
- `liquidity[address]` – LP balance per provider

---

## Mathematical Implementation

### Constant Product Formula

The AMM uses the invariant:

x * y = k

yaml
Copy code

Where:
- `x` = reserve of token A
- `y` = reserve of token B
- `k` = constant value (increases due to fees)

After each swap, the reserves update while preserving the invariant.

---

### Fee Calculation (0.3%)

A 0.3% fee is applied to every swap:

amountInWithFee = amountIn * 997
numerator = amountInWithFee * reserveOut
denominator = (reserveIn * 1000) + amountInWithFee
amountOut = numerator / denominator

yaml
Copy code

The fee remains inside the pool, increasing `k` and rewarding liquidity providers.

---

### LP Token Minting

#### Initial Liquidity Provider

liquidityMinted = sqrt(amountA * amountB)

shell
Copy code

The first provider sets the initial price ratio.

#### Subsequent Providers

Liquidity must follow the existing price ratio:

liquidityMinted = (amountA * totalLiquidity) / reserveA

yaml
Copy code

---

### Liquidity Removal

When LP tokens are burned:

amountA = (liquidityBurned * reserveA) / totalLiquidity
amountB = (liquidityBurned * reserveB) / totalLiquidity

yaml
Copy code

Providers receive their proportional share, including earned fees.

---

## Setup Instructions

### Prerequisites

- Docker & Docker Compose
- Node.js (for local execution)
- Git

---

### Installation (Docker – Recommended)

```bash
git clone <your-repository-url>
cd dex-amm
docker-compose up -d
docker-compose exec app npm test
Compile Contracts
bash
Copy code
docker-compose exec app npm run compile
Run Tests
bash
Copy code
docker-compose exec app npm test
Check Coverage
bash
Copy code
docker-compose exec app npm run coverage
Stop Docker
bash
Copy code
docker-compose down
Running Locally (Without Docker)
bash
Copy code
npm install
npm run compile
npm test
Security Considerations
Uses Solidity ^0.8.x (built-in overflow protection)

Uses ReentrancyGuard to prevent reentrancy attacks

Validates all inputs (non-zero amounts, sufficient balances)

Fees applied before swap calculation

Reserves tracked internally (not via balanceOf)

Known Limitations
Single token pair only

No slippage protection (minAmountOut not implemented)

No deadline parameter for swaps

Not optimized for gas usage

Not audited (educational purpose only)

Conclusion
This project demonstrates a complete AMM-based DEX implementation with:

Correct mathematical foundations

Secure smart contract patterns

Comprehensive testing

Dockerized evaluation environment

It serves as a strong foundation for understanding DeFi protocols such as Uniswap.
# dex-amm
