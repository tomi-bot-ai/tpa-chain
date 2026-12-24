# Security model

- Consensus keys, wallet secrets, mnemonics, private SSH keys, server credentials, keyring state, private validator state, logs containing sensitive content and host deployment configuration must never enter this repository.
- The hosted testnet daemon's RPC and P2P bind to loopback. A restricted, authenticated, read-only bridge permits only fixed status/block/transaction/account/history/staking/delegation queries. Public HTTPS endpoints validate parameters, have timeouts, rate/concurrency limits and fail closed on stale status.
- Both RPCs are probed and a common finalized block compared when possible; a single healthy RPC is reported explicitly. A shared VPS is a single failure domain.
- Browser data is rendered as text, not trusted markup. Public-address operations do not request keys or seeds. The wallet's unsigned draft is not a signed transaction.
- Test keyrings are for disposable test funds only. Production signing and recovery require separate audited key-management controls.
- Never clone a live validator's signing key or reset its signing state. Validate every release and genesis before startup.
- The current SDK SimApp-based candidate is not independently audited or a production security certification.

See [SECURITY.md](../SECURITY.md) for reporting.
