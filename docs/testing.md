# Test evidence

Machine-readable, timestamped evidence is stored in `evidence/`. Historical snapshots should not be mistaken for current network status.

| Evidence | Meaning |
|---|---|
| initial-testnet-verification.json | Initial single-validator hosted deployment and native transfer |
| two-validator-verification.json | Two consensus validators, same block, both signed |
| functional-verification.json | New native test transfer, amount and fee, balances, both nodes observed, browser functional checks |

Functional test transaction: 726DCE1F302DBDAD5E5ED25B13E432EFE1BA24F33D33F1A7A96D3C09378DED8A, block 381, 123456 utpa (0.123456 test TPA), fee 5000 utpa; recipient balance advanced from 1234567 to 1358023 utpa.

Browser verification passed outgoing/incoming activity, staking pool/delegations/rewards, address validation and copy, unsigned message and insufficient funds rejection, Explorer exact transfer and fee, indexed account history, live network checks, developer docs and responsive 390px layout.

RPC fallback test simulated an unavailable first endpoint without shutting down the first validator. The second returned a fresh read; both real nodes remained running.

Run `node scripts/smoke-api.cjs` against public read endpoints for current integration checks. These tests are not an independent security audit or production performance benchmark.

TPA Pay browser checks also passed exact transfer matching and rejection of incorrect amount or recipient, including responsive mobile layout. No payout or order credit was created.
