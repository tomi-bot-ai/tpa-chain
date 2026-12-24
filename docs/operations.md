# Network operations and production release gates

## Current deployment
Two testnet validators on one VPS, with unique consensus keys, both verified signing a common block. The validators are not independent operators and share host, network, provider and power failure domains. Current consensus power distribution is measured in the network API; the second validator has a small proportion of power and cannot sustain consensus by itself if the primary loses quorum.

Two additional validator deployments are planned; separate hosts and operators are not yet provisioned. For production, configure independent hosts/operators and appropriately distributed voting power, secure private key custody, backups, monitoring and incident procedures.

## Monitoring
Use live status and verify freshness, chain ID, current height, commit signatures, total signed voting power, and both RPC observations. Never equate an active process with a bonded validator. Read-path RPC fallback was exercised without stopping the chain. This does not establish resilience to host loss or loss of quorum.

## Release gates
1. Freeze and validate production chain ID, genesis digest, denomination, allocations and vesting.
2. Reproduce release binaries and verify license/dependencies and integrity.
3. Deploy independent validators and secure node/peer connectivity; rehearse chain halt/recovery and node replacement without duplicate signatures.
4. Verify transactions, fees, deposits and withdrawals end-to-end in approved staging; verify wallet custody and hardware signing.
5. Complete independent security testing, operational readiness, incident response, required legal review and exchange-specific integration requirements.
6. Publish release hashes and mainnet operator documentation only after approval.

Current state is a staging candidate. No public mainnet or real funds should be accepted through these services.
