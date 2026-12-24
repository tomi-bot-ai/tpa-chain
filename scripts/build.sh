#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/.upstream"
[[ ! -e "$SRC" ]] || { echo "Refusing to reuse existing source worktree: $SRC" >&2; exit 1; }
command -v go >/dev/null
go version
git clone --depth 1 --branch v0.50.14 https://github.com/cosmos/cosmos-sdk.git "$SRC"
[[ "$(git -C "$SRC" rev-parse HEAD)" == f2e6295b662fdb27ea33da1296c29588ccdaab42 ]]
git -C "$SRC" apply --check "$ROOT/source/tpa-chain.patch"
git -C "$SRC" apply "$ROOT/source/tpa-chain.patch"
mkdir -p "$ROOT/build"
cd "$SRC/simapp"
CGO_ENABLED=0 GOWORK=off GOTOOLCHAIN=local go build -tags netgo -ldflags '-X github.com/cosmos/cosmos-sdk/version.Name=TPAChain -X github.com/cosmos/cosmos-sdk/version.AppName=tpachaind -X github.com/cosmos/cosmos-sdk/version.Version=0.1.0-devnet' -o "$ROOT/build/tpachaind" ./simd
echo "Built staging daemon: $ROOT/build/tpachaind"
