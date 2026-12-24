# Build and node operator guide

## Requirements
Linux x86-64, Git, Go 1.23.12, disk and memory appropriate to chain load. The current VPS size has been sufficient for the low-volume hosted testnet, not a benchmark of production capacity.

Build in a fresh directory:
```bash
bash scripts/build.sh
./build/tpachaind version --long
```
The script clones the public upstream v0.50.14 tag, verifies exact commit identity, applies the reviewed TPA patch and builds the CLI. It does not overwrite an existing worktree or use a private key. Build hashes can differ across OS/toolchain/flags; compare release hashes only against binaries produced by the same published build process.

## Local development network
The **hosted** testnet genesis in this repository is provided for verification. Raw P2P is not public, so copying that genesis alone will not let another computer join. Do not reuse existing validator keys, genesis operator accounts or real funds.

For an isolated disposable local experiment with fresh keys, use a different chain ID, e.g. `tpa-docs-local-1`. Initialize a fresh data directory, set native denom `utpa`, set local-only RPC/P2P listeners, add new test accounts, create a genesis validator and validate genesis with the daemon commands. Check `tpachaind init --help`, `tpachaind genesis --help` and `tpachaind start --help` for the pinned build. Keep keyring and data directories outside Git. The test keyring is unencrypted and appropriate only for disposable test accounts.

## Hosted genesis verification
```bash
sha256sum testnet/genesis.json
```
Expected: 1be1c7a80192bcd191c8854e93c9d86db20699a9628a479d52809d6ae0c5436a.

## Joining future networks
Independent operators need a separate host, fresh local consensus key, approved release/genesis, secure peer connectivity, state synchronization plan, and operator funding for validator registration. Never copy a running consensus private key or decrease its signing state. Public raw RPC and seed/peer endpoints will be documented only after deployment and testing.

This source is a staging candidate, not a production release.
