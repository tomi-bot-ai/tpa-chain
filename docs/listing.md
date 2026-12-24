# Listing and exchange integration

This repository provides verification materials for technical pre-review: native chain identity, source provenance, denomination, genesis digest, publicly accessible testnet Explorer, read-only API, tokenomics approval and historical test evidence.

## Current limitations
- Chain ID tpa-testnet-1 is a testnet, not mainnet.
- No circulating production TPA, exchange market price, live listing, deposit or withdrawal integration is claimed.
- Both hosted validator processes run on one VPS. Two additional deployments are planned; independent validators are not yet established.
- Production genesis, signed release, independent security review, operations and applicable regulatory/exchange onboarding checks remain gates.
- No production RPC, exchange deposit/withdrawal adapter, liquidity or fiat payout is enabled.

## Technical integration when mainnet is approved
Publish mainnet chain ID and genesis hash; native denomination and decimals; deposit-address format and memo policy; confirmed RPC/REST endpoints and availability policy; fee rules; confirmation/finality requirements; signing and wallet integration instructions; reconciliation and reorg/incident handling; operational contacts and versioned release notes.

For initial technical review, link the current official developer portal and read-only API. Do not present hosted test coins as tradable assets.
