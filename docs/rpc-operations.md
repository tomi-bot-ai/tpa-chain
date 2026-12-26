# Hosted testnet RPC operations
Date: 2026-12-26. A separate non-voting full node runs on the existing testnet VPS. Both existing voting processes remain on one host. The new read edge fails closed during sync. At 01:28 UTC on 2026-12-26, the full node completed synchronization; all three same-host processes agreed on the common block and the local read gateway returned HTTP 200. The monitor was healthy with no active alerts. See [verified synchronization evidence](../evidence/rpc-synchronized-20261226.json).

| Component | Binding | Status |
|---|---|---|
| CometBFT RPC | 127.0.0.1:28657 | dedicated testnet node |
| Cosmos REST | 127.0.0.1:28317 | loopback only |
| Cosmos gRPC | 127.0.0.1:29090 | loopback only |
| Read gateway | 127.0.0.1:3218 | enabled; fails closed until synchronized |
| Existing public read API | https://tpachain.com/api/testnet/status | live |
| Dedicated HTTPS read-only RPC / selected REST | https://tpachain.com/rpc/testnet/ | live, verified |
| Raw RPC, REST and gRPC ports | loopback only | not public |

The [gateway](../scripts/rpc-edge/tpa-rpc-edge.py) uses explicit GET allowlists, chain identity, freshness, sync state and zero voting power checks, 8 MiB upstream cap, four-second timeout, 12 concurrent requests and a 5 requests/second token bucket (burst 12). No broadcast or arbitrary proxy routes. Public HTTPS routing is active via the existing web server and a restricted encrypted reverse SSH tunnel (loopback remote forwarding only, no shell, source-restricted public key; automatic reconnect and boot enabled). Nginx limits 3 requests/second per IP (burst 6) and four concurrent connections per IP; excess returned HTTP 429 in the test. These controls are not volumetric DDoS protection. Never expose validator RPC directly.

The [monitor](../scripts/rpc-edge/tpa-rpc-monitor.py) checks chain identity, block freshness, expected testnet voting power, cross-node block agreement, RAM and disk. Systemd timer every 30 seconds; local journal alert transitions active. External notification delivery is not configured.

## Public verification
On 2026-12-26, external HTTPS checks verified synchronized zero-voting-power testnet RPC status, block/hash and canonical commit, historical transfer, Cosmos REST node info and balances. Broadcast and unsafe paths returned 404, invalid height 400, POST 405, and bounded burst requests produced 429. Existing read-only API and site remained live. See [actual test evidence](../evidence/public-testnet-rpc-20261226.json) and [repeatable smoke test](../scripts/verify-public-testnet-rpc.cjs). The endpoint is GET-only; it is not a full public JSON-RPC, WebSocket, gRPC or mainnet service. Public edge and tunnel are not redundant.

## Upgrades and recovery
Pin source commit and binary SHA-256, test on a separate fixture, document compatibility and schedule consensus changes via independent review. Verify common block and application hashes before and after. Never restore stale validator signing state or duplicate consensus keys. Rebuild non-voting nodes from verified genesis and authorized snapshots. Verify backup checksums and keep operator keys off public backups. Root-only backup of non-signing stage configuration verified; restart testing limited to gateway. No consensus upgrade or mainnet activation performed.
