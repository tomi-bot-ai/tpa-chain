# TPA Chain - Trading Pro Analytic

TPA Chain is a native-asset blockchain development project built from the Cosmos SDK SimApp reference application, with CometBFT consensus. This repository contains the project-specific source patch, pinned upstream source, exact public testnet genesis, developer documentation, integration examples and reproducible verification evidence.

**Current release status: hosted testnet, not mainnet.** No real TPA has been issued through this testnet. No exchange listing, deposit/withdrawal service, public transaction broadcasting, real staking rewards or fiat payout provider is active.

## Network
- Chain ID: `tpa-testnet-1`
- Native denomination: `utpa` (1 TPA = 1,000,000 utpa)
- Account prefix: `tpa`; validator prefix: `tpavaloper`
- Pinned SDK source: v0.50.14; CometBFT v0.38.12
- Two validators verified in consensus on one VPS; independent operators are not yet verified.
- Hosted testnet genesis SHA-256: `1be1c7a80192bcd191c8854e93c9d86db20699a9628a479d52809d6ae0c5436a`.

| Resource | Location |
|---|---|
| Website | https://tpachain.com/ |
| Live network | https://tpachain.com/network/ |
| Explorer | https://tpachain.com/explorer/ |
| Developer portal | https://tpachain.com/developers/ |
| Live public status | https://tpachain.com/api/testnet/status |
| Dedicated testnet RPC (read-only HTTPS) | https://tpachain.com/rpc/testnet/status |
| Wallet | https://tpachain.com/wallet/ |
| Whitepaper | https://tpachain.com/whitepaper.pdf |

## Documentation
- [Architecture and source provenance](docs/architecture.md)
- [Build and node operator guide](docs/build-and-node.md)
- [Public API reference](docs/api.md)
- [Machine-readable OpenAPI specification](docs/openapi.json)
- [Native asset and tokenomics](docs/tokenomics.md)
- [Network operations and release gates](docs/operations.md)
- [Security model](docs/security.md)
- [Testing and verification](docs/testing.md)
- [Exchange integration and listing readiness](docs/listing.md)
- [Public testnet genesis](testnet/genesis.json)
- [Developer smoke test](scripts/smoke-api.cjs)
- [Source patch and upstream license](source/UPSTREAM.md)

- [Hosted RPC operations and recovery](docs/rpc-operations.md)
- [Real spot quote integration](docs/market-integration.md)
- [Exchange technical pre-review package](docs/listing-review-pack.md)
- [Live testnet transfer verification](evidence/live-exchange-verification-20261226.json)
- [Unsigned withdrawal rehearsal](evidence/withdrawal-rehearsal-20261226.json)

## Quick start
Run `node scripts/smoke-api.cjs` using Node.js 20+ to verify live read-only integrations. To build a local daemon on Linux with Git and Go 1.23.12, follow [the build guide](docs/build-and-node.md). The current hosted testnet is not open for joining through public P2P; build a distinct local test network instead.

Refer to [SECURITY.md](SECURITY.md) for vulnerability reports. Upstream license is preserved. Licensing of TPA-specific documentation/contributions is pending owner approval.

Public testnet documentation is published in this repository. The [versioned pre-release](https://github.com/tomi-bot-ai/tpa-chain/releases/tag/v0.1.0-testnet-docs) is a reproducible documentation snapshot, not a mainnet launch. Mainnet deployment remains a separate decision.
