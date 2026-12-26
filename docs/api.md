# Developer API (hosted testnet)

Base URL: `https://tpachain.com/api/testnet`. Public read-only HTTPS GET, no credentials, cross-origin public reads enabled. Requests are rate limited. Response envelope: `{"ok":true,"data":...}`. Invalid parameters, missing/index-unavailable data, transient failure and rate-limit responses may be returned; handle HTTP errors and retry with backoff. Never silently substitute simulated data.

| Endpoint | Parameters | Returned data |
|---|---|---|
| /status | none | Chain ID, height, time, validators, peers, recent blocks and indexed transactions, RPC observations, finalized commit verification |
| /block | height | Block hash, app hash, proposer, time, transaction hashes |
| /tx | hash | Result code, height, fee, fee payer, gas, message types, recorded transfer events |
| /account | address | Public spendable balances in native denominations |
| /history | address | Up to 20 recent unique indexed message-sender and transfer events, directional transfers, hasMore |
| /staking | none | Validator operator status, bonded test tokens, commission rates, current testnet supply and staking params |
| /delegations | address | Delegations, unbonding entries, reward totals for a public account |

Examples:
```bash
curl https://tpachain.com/api/testnet/status
curl 'https://tpachain.com/api/testnet/block?height=381'
curl 'https://tpachain.com/api/testnet/tx?hash=726DCE1F302DBDAD5E5ED25B13E432EFE1BA24F33D33F1A7A96D3C09378DED8A'
curl 'https://tpachain.com/api/testnet/account?address=tpa1dl8wk6kdtpmsxeq8l8rt5stpueh8dh8u03l477'
curl 'https://tpachain.com/api/testnet/history?address=tpa1dl8wk6kdtpmsxeq8l8rt5stpueh8dh8u03l477'
curl https://tpachain.com/api/testnet/staking
curl 'https://tpachain.com/api/testnet/delegations?address=tpa1zr0szrq3g8q3hq3wxla20prtnnhesvmxn22p68'
```

Amounts are strings in `utpa`. Use integer arithmetic, not floating-point, for transfers and reconciliation. Decimal test reward units may be returned by the distribution module. The account endpoint reports spendable bank balances, not delegated amounts. History is a recent indexed view and is not an exhaustive archive.

## Verification flow
Obtain transaction details, require result code 0, compare the **expected recipient and exact sum of recorded transfer events in utpa**; do not count fee events as principal. Read status to confirm the chain ID and a current block at or beyond the transaction block. This is a read-only check, not an authenticated customer/payment/order match. No payout, deposit credit, settlement or signing action is authorized through these endpoints.

## Signing and broadcasting
Raw RPC, gRPC, public P2P, broadcast and signing are not exposed through this read bridge. Wallet can prepare a non-signed native message with a suggested staging fee, not a complete signed transaction. Production signer, chain configuration and transaction submission must be independently validated.

Machine-readable OpenAPI: [openapi.json](openapi.json) and https://tpachain.com/testnet-openapi.json.

## Dedicated hosted testnet RPC and REST (GET-only)
Base: https://tpachain.com/rpc/testnet/ . This is a restricted CometBFT read gateway, not a raw JSON-RPC POST, transaction broadcast, WebSocket, gRPC or production service.
Examples:
    curl https://tpachain.com/rpc/testnet/status
    curl 'https://tpachain.com/rpc/testnet/block?height=381'
    curl 'https://tpachain.com/rpc/testnet/commit?height=381'
    curl https://tpachain.com/rpc/testnet/rest/cosmos/base/tendermint/v1beta1/node_info

Expected chain ID tpa-testnet-1; gateway requires a synchronized non-voting node with fresh blocks. Public edge rate limits 3 requests/sec per IP (burst 6), shared upstream additionally limits requests. Respect 429 and use backoff. Public raw ports, signing and broadcasting are disabled. See [RPC operations](rpc-operations.md) and [verified live checks](../evidence/public-testnet-rpc-20261226.json).
