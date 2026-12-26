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


## RPC edge candidate (2026-12-25)
The [read-only RPC edge candidate](../scripts/rpc-edge/README.md) implements a narrowly scoped, loopback-only CometBFT GET proxy with chain-identity, synchronization and freshness checks. It passed 22 synthetic gateway checks and nine actual RPC reads plus two blocked write attempts on a disposable TPA testnet using the pinned binary. See [verification evidence](../evidence/rpc-candidate-verification.json). That historical candidate evidence predates the verified hosted testnet HTTPS deployment below; it does not demonstrate mainnet readiness. Dedicated RPC infrastructure, cross-host and independent-operator verification, production genesis ceremony and independent review remain required.

## 2026-12-26 testnet deployment and pre-review
A non-voting RPC node, read gateway and monitoring timer were deployed on the existing testnet VPS. The new node completed synchronization at 01:28 UTC and the local gateway returned HTTP 200. The dedicated testnet gateway is now publicly routed via restricted HTTPS GET at https://tpachain.com/rpc/testnet/ and verified externally. [Live RPC evidence](../evidence/public-testnet-rpc-20261226.json). See [RPC operations](rpc-operations.md), [market integration](market-integration.md), [listing review pack](listing-review-pack.md) and [live testnet transfer evidence](../evidence/live-exchange-verification-20261226.json). No production deposit credit or signed withdrawal was enabled.
