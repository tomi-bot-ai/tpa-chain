# Architecture and provenance

## Protocol
The daemon is derived from Cosmos SDK SimApp, not a new consensus algorithm or ERC-20 contract. It uses native SDK bank, staking, distribution, governance and other inherited modules with CometBFT 0.38.12.

| Component | Verified source |
|---|---|
| Upstream tag | Cosmos SDK v0.50.14 |
| Upstream commit | f2e6295b662fdb27ea33da1296c29588ccdaab42 |
| Local TPA source commit | 46165e2c4a161bb614f866a068c8df3b5ebca4a4 |
| Module version label | 0.50.8, replaced by local checked-out source in simapp/go.mod |
| Build toolchain used | Go 1.23.12 |
| CometBFT | v0.38.12 |
| Native denom / prefixes | utpa / tpa, tpavaloper, tpavalcons |

The actual TPA source delta changes five upstream files: application name, CLI command name, account and validator prefixes, and default staking denomination. It does not establish a new independently audited consensus engine. See [source patch](../source/tpa-chain.patch).

## Hosted topology

Validator 1 and validator 2 run as distinct non-root system services with distinct consensus keys, data directories and loopback RPC/P2P endpoints. Both run on a single physical hosting failure domain. The public website uses a restricted SSH bridge (read-only, source-bound, forced command) to retrieve approved JSON views; raw RPC and P2P remain private.

The read bridge probes both loopback RPCs, requires fresh blocks, compares a common finalized block when both are healthy, and reports current commit signatures. It can select the second RPC if the first fails. This is read-path failover only; consensus may halt if voting power cannot reach quorum.

## Service separation
- Explorer: blocks, indexed transactions, event-derived amounts/fees, account reads, recent history.
- Wallet: public address verification, history, balances, staking reads, unsigned testnet transfer preparation.
- TPA Pay: testnet transfer matching, no payout or credit.
- Native testnet and commercial Trading Pro Analytic applications are separate.
