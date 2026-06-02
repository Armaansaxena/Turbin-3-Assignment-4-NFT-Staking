# Solana NFT Staking Program (Metaplex Core)

A professional NFT staking solution built on the Solana blockchain using the **Anchor Framework** and **Metaplex Core**. This program allows users to stake their Metaplex Core assets to earn rewards over time.

## 🚀 Features

-   **Metaplex Core Integration**: Leverages the latest Metaplex Core standard for efficient NFT management.
-   **Automated Rewards**: Earn SPL tokens based on staking duration and a configurable basis points (BPS) rate.
-   **Security**: Uses Core's `FreezeDelegate` plugin to lock assets during staking, ensuring they cannot be moved while staked.
-   **Dynamic Attributes**: Tracks staking status and timestamps directly on the asset using Core's `Attributes` plugin.
-   **Freeze Period**: Configurable lock-up period before users can unstake.

## 🏗️ Architecture

### Program PDAs

-   **Config Account**: Stores global staking parameters for a collection.
    -   Seed: `[b"config", collection_pubkey]`
-   **Update Authority**: Acts as the delegated authority for the Metaplex Core collection.
    -   Seed: `[b"update_authority", collection_pubkey]`
-   **Rewards Mint**: The SPL token mint used for distributing rewards.
    -   Seed: `[b"rewards_mint", config_pubkey]`
-   **Stake State**: Individual account tracking per staked asset.
    -   Seed: `[b"stake", asset_pubkey]`

### Metaplex Core Plugins

The program utilizes two main plugins:
1.  **Attributes**: Stores `staked` (boolean) and `staked_at` (timestamp) metadata on the asset.
2.  **FreezeDelegate**: Freezes the asset upon staking and unfreezes it upon unstaking.

## 🛠️ Instructions

### 1. `initialize`
Sets up the staking configuration for a specific collection.
-   **Arguments**: `rewards_bps` (reward rate), `freeze_period` (days).
-   **Purpose**: Creates the `Config` account and the `Rewards Mint`.

### 2. `create_collection`
Creates a new Metaplex Core collection managed by the program.
-   **Purpose**: Initializes a Core collection where the program's PDA is the update authority.

### 3. `mint_asset`
Mints a new Metaplex Core asset into the managed collection.
-   **Purpose**: Allows users to create NFTs that are compatible with the staking program.

### 4. `stake`
Stakes a Metaplex Core asset.
-   **Purpose**: 
    -   Sets `staked: true` and the current timestamp in the asset's attributes.
    -   Freezes the asset using the `FreezeDelegate` plugin.
    -   Initializes a `StakeState` account.

### 5. `unstake`
Unstakes the asset and claims rewards.
-   **Purpose**:
    -   Verifies the `freeze_period` has passed.
    -   Calculates rewards based on elapsed time.
    -   Mints reward tokens to the user's ATA.
    -   Unfreezes the asset and updates attributes to `staked: false`.

## 💰 Rewards Calculation

Rewards are calculated using the following formula:
```
Rewards = (Elapsed Seconds * rewards_bps * 10^decimals) / 10000
```
*Note: `rewards_bps` is the amount of tokens earned per second in basis points.*

## 💻 Tech Stack

-   **Language**: Rust
-   **Framework**: Anchor (v0.31.1)
-   **NFT Standard**: Metaplex Core
-   **Token Program**: SPL Token / Token Extensions (Interface compatible)
-   **Testing**: TypeScript with LiteSVM

## 🚦 Getting Started

### Prerequisites

-   Solana CLI
-   Anchor CLI
-   Node.js & Yarn

### Installation

1. Clone the repository:
   ```bash
   git clone <repo-url>
   cd nft-staking
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Build the program:
   ```bash
   anchor build
   ```

### Testing

The project uses `LiteSVM` for high-performance testing.

```bash
npm test
```

## 📸 Verification

### Automated Tests
All core functionality is verified with a comprehensive test suite.

```text
  nft-staking
    ✔ Is initialized!
    ✔ Creates a collection
    ✔ Mints an asset
    ✔ Stakes the asset
    ✔ Unstakes the asset

  5 passing (245ms)
```

### Test Screenshot
![Test Results](tests_passing.png)
*(Note: Replace the path above with your actual screenshot)*

## 🔒 Security

-   The `update_authority` PDA ensures only the program can modify critical asset plugins during staking.
-   `FreezeDelegate` prevents asset transfers while staked.
-   Validation checks ensure users can only unstake their own assets.

## 📜 License

MIT
