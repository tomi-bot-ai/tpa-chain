# Spot quote and wallet integration
Live Network, Explorer, wallet staking tab and developer portal checked on 2026-12-26. The standalone /staking/ path is not supported.
The swap preview uses actual Kraken spot quotes for supported assets. Use internal asset identifiers rather than tickers:
```sh
curl 'https://tpachain.com/api/swap-quote?from=solana&to=usdc-eth&amount=1'
```
Verified examples: solana -> usdc-eth, ethereum, bitcoin. Preserve quote source and fetch time. Indicative spot estimate only: no guaranteed execution price, TPA market price or liquidity. On failure display unavailable, no synthetic fallback. Unsupported TPA pricing rejected. No order placement, swap execution, real funds or settlement. [Live evidence](../evidence/live-integration-20261226.json) and [repeatable check](../scripts/verify-live-release.cjs).
