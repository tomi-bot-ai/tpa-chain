# TPA Chain RPC and validator deployment gate — 2026-12-25
Status: production-oriented implementation candidate, NOT mainnet. Existing live chain is tpa-testnet-1.

## Dedicated RPC node
- Use a new separately managed full node for production. The supplied prepare-testnet-rpc.sh is for a temporary dedicated non-validator testnet node on the current host only, after checking spare RAM and disk. It refuses a different network/binary/genesis and does not copy validator keys or modify validator services.
- Run check, prepare, and start separately following operator review. RPC is loopback-only at 28657; P2P loopback-only at 28656. Sync from the local testnet peer. Verify status.network=tpa-testnet-1, catching_up=false, voting_power=0, matching committed block hash and health. If the node causes pressure, stop only the new service.
- For separate VPS, use the existing bootstrap-vps.sh with role rpc, independently reviewed release manifest, dedicated sentry/private peer links, and no signing authority. Do not point mainnet software to a testnet genesis.
- HTTPS edge upstream via a dedicated restricted SSH tunnel or private overlay, forwarding loopback RPC only. Never expose a validator's raw RPC, SSH, gRPC, REST, pprof, or unsafe commands. Use a dedicated tunnel identity with narrowly scoped permitopen; do not reuse or transfer the validator's keys. Verify server host key out of band. Secure and monitor the tunnel before configuring the public route.

## Edge
- rpc-readonly-gateway.cjs binds loopback only. Fixed upstream local port, exact expected chain ID, live freshness and sync checks, GET method allowlist, bounded arguments/concurrency/response, timeouts and fail-closed behavior.
- Run node test-rpc-gateway.cjs. Tests use a synthetic RPC service; passing them does NOT prove live node integration.
- Configure an HTTPS nginx route for the testnet separately after live raw RPC verification. Use per-IP limits and connection cap; do not enable arbitrary JSON-RPC POST methods, websocket, transaction broadcasting, mempool/debug or raw node ports.
- A production mainnet RPC requires approved mainnet genesis, independently run nodes with isolated signers and reliable peer links, signed release, audit/legal gates, and the real live network. Mainnet status is not claimed.
- Exchange wallet deposit monitoring uses block/commit/tx results with verified chain ID and successful execution, unique transaction classification and reconciliation. Withdrawals require a separately authenticated, audited signing/broadcast path and are not public on this edge.

## Ceremonial gates
Approved 100,000,000 TPA allocation: community 40%; founder 20% (12 month cliff, 36 month linear thereafter); treasury 20%; validator reserve 15%; liquidity 5%.
Owner addresses, reserve and liquidity restrictions, verified multisig signers, independent operators and consensus public keys, actual genesis UTC, and four signed gentxs are prerequisites. Never substitute fixture accounts. No mainnet launch, transaction broadcasting or real fund distribution is enabled.

## Acceptance before exposing HTTPS
- Actual independent host/operator identities documented; no shared consensus keys.
- Exact chain ID and genesis checksum, current height and block time; full node voting power zero; compare finalized hash with healthy nodes at same height.
- Test allowed methods and rejection of unsupported methods, stale/wrong/syncing upstream, resource limits, long requests, rate limits and loss of the tunnel.
- Security/operations review; load and failover tests; monitor node freshness and availability; preserve rollback instructions and separate network labels.
