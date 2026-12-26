# TPA Chain - technical listing pre-review
Prepared 2026-12-26. For early technical due diligence, not a declaration of mainnet availability or exchange acceptance.

## Asset profile
- TPA Chain (Trading Pro Analytic): native Cosmos SDK v0.50.14 / CometBFT v0.38.12 chain development project.
- TPA; utpa; six decimals; account prefix tpa; validator operator prefix tpavaloper. No token contract address.
- Hosted chain tpa-testnet-1; genesis SHA-256 1be1c7a80192bcd191c8854e93c9d86db20699a9628a479d52809d6ae0c5436a. Worthless testnet funds.
- Mainnet chain ID/genesis hash, release date and production RPC not finalized/activated.
- Approved proposed genesis 100,000,000 TPA: community 40%, founder 20%, treasury/development 20%, validator reserve 15%, liquidity 5%. Founder 12-month cliff then 36-month linear vesting. Target zero scheduled inflation; not an immutable supply cap. Production issuance, vesting and controls unverified.
- Two live testnet voting processes share one host with unequal voting power. Two further deployments pending. Separate keys/processes do not establish independence. A third, non-voting testnet RPC node synchronized on the same host: all three matched the common block and the local gateway returned HTTP 200. Dedicated testnet read-only RPC and selected REST are now reachable via HTTPS at https://tpachain.com/rpc/testnet/; observed public reads and denied writes/rate limits are recorded in [public RPC evidence](../evidence/public-testnet-rpc-20261226.json). No public raw ports, gRPC or production RPC.
- Real trading, exchange custody integration, liquidity and TPA market price not verified. Independent audit and legal review outstanding.

## Resources
Site https://tpachain.com/ ; explorer https://tpachain.com/explorer/ ; developers https://tpachain.com/developers/ ; wallet https://tpachain.com/wallet/ ; whitepaper https://tpachain.com/whitepaper.pdf ; source https://github.com/tomi-bot-ai/tpa-chain
[API](api.md), [architecture](architecture.md), [build](build-and-node.md), [tokenomics](tokenomics.md), [security](security.md), [RPC operations](rpc-operations.md), [testnet genesis](../testnet/genesis.json), [integration evidence](../evidence/live-integration-20261226.json), [historical testnet transfer evidence](../evidence/live-exchange-verification-20261226.json).

## Exchange integration
Use exact integer utpa amounts; validate chain, trusted checkpoint, transaction hash, success, exact recipient, native MsgSend amount, memo and inclusion. Multi-RPC agreement is not independent light-client verification. Never credit solely from this reference. Testnet withdrawal rehearsal constructs unsigned messages and checks authorization/idempotency against historical testnet evidence. No new broadcast, signer, ledger credit or real settlement. Test durable idempotent ledger, trusted verification, isolated signing, withdrawal authorization, fee/memo policy, finality and incident handling before production.

## Open release gates
Final signed production genesis and release; verified vesting/authority and supply controls; independent validator quorum across fault domains; redundant synchronized public production RPC with DDoS mitigation and on-call alerts; independent security review; applicable legal/regulatory and exchange onboarding documentation; tested custody deposit/withdrawal integration and liquidity. Do not represent these as complete.

## Official application entry points (verified 2026-12-26)
- Binance: https://www.binance.com/en-GB/support/faq/how-to-get-your-coin-listed-on-binance-com-053e4bdc48364343b863d1833618d8ba
- Kraken: https://www.kraken.com/get-listed
- Coinbase: https://www.coinbase.com/assethub

Issuer identity and approved contacts must be supplied by the project owner through official processes. No application submitted or approval implied. Refresh live evidence before submitting.
