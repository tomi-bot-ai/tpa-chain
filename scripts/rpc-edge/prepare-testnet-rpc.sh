#!/usr/bin/env bash
# Dedicated non-signing testnet RPC node on current validator host for STAGING only.
set -euo pipefail
umask 077
BIN=/opt/tpa-chain/bin/tpachaind
SOURCE=/var/lib/tpa-chain/node
HOME_RPC=/var/lib/tpa-chain-rpc-testnet
USER_RPC=tpa-rpcnode
UNIT=/etc/systemd/system/tpa-chain-rpc-testnet.service
GEN_SHA=1be1c7a80192bcd191c8854e93c9d86db20699a9628a479d52809d6ae0c5436a
BIN_SHA=13e4032a05aeb5e7dfc308f9dbdd49f1e049fc8b0ce661d58d3cc5e6f106351e
test "$(id -u)" -eq 0
case "${1:-}" in check|prepare|start) ;; *) echo 'Usage: check | prepare | start';exit 2;; esac
test "$(uname -m)" = x86_64
echo "$BIN_SHA  $BIN" | sha256sum -c -
echo "$GEN_SHA  $SOURCE/config/genesis.json" | sha256sum -c -
curl --fail --silent --max-time 5 http://127.0.0.1:26657/status | python3 -c 'import json,sys;r=json.load(sys.stdin)["result"];assert r["node_info"]["network"]=="tpa-testnet-1" and not r["sync_info"]["catching_up"];print("Existing testnet height",r["sync_info"]["latest_block_height"])'
if [ "$1" != start ]; then
  test "$(nproc)" -ge 4
  test "$(awk '/MemAvailable:/{print $2}' /proc/meminfo)" -ge 2097152 || { echo 'At least 2GiB AVAILABLE RAM required; use separate host otherwise';exit 1; }
  test "$(df -Pk /var/lib | awk 'NR==2{print $4}')" -ge 25000000 || { echo 'At least 25GB free disk required';exit 1; }
  test ! -e "$HOME_RPC" && test ! -e "$UNIT" && ! getent passwd "$USER_RPC" > /dev/null || { echo 'Existing RPC node/user found; no overwrite';exit 1; }
  test -z "$(ss -H -ltn '( sport = :28656 or sport = :28657 or sport = :28658 )')" || { echo 'RPC port conflict';exit 1; }
fi
if [ "$1" = check ]; then echo 'Preflight passed; no changes made';exit 0;fi
if [ "$1" = prepare ]; then
  PEER=$(runuser -u tpa-node -- "$BIN" comet show-node-id --home "$SOURCE")
  [[ "$PEER" =~ ^[0-9a-f]{40}$ ]]
  useradd --system --user-group --create-home --home-dir "$HOME_RPC" --shell /usr/sbin/nologin "$USER_RPC"
  chmod 0700 "$HOME_RPC"
  runuser -u "$USER_RPC" -- "$BIN" init rpc-testnet-1 --chain-id tpa-testnet-1 --default-denom utpa --home "$HOME_RPC" > /dev/null 2>&1
  # Copy ONLY the exact public genesis. Never keys, node state, wallet or validator config.
  install -o "$USER_RPC" -g "$USER_RPC" -m 0600 "$SOURCE/config/genesis.json" "$HOME_RPC/config/genesis.json"
  python3 - "$HOME_RPC" "$PEER" <<'PY'
import pathlib, sys, re, tomllib
root=pathlib.Path(sys.argv[1]); peer=sys.argv[2]
def update(p, section, key, value):
    s=p.read_text()
    pattern=rf'(?ms)(^\[{re.escape(section)}\]\r?\n)(.*?)(?=^\[|\Z)' if section else r'(?ms)\A()(.*?)(?=^\[|\Z)'
    m=re.search(pattern,s); assert m, section
    b,n=re.subn(r'(?m)^'+re.escape(key)+r'\s*=[^\r\n]*',lambda _: key+' = '+value,m.group(2)); assert n==1, key
    s=s[:m.start(2)]+b+s[m.end(2):]; tomllib.loads(s);p.write_text(s)
c=root/'config/config.toml';a=root/'config/app.toml'
for section,key,value in [
 ('','proxy_app','"tcp://127.0.0.1:28658"'),('rpc','laddr','"tcp://127.0.0.1:28657"'),('rpc','unsafe','false'),('rpc','pprof_laddr','""'),
 ('rpc','max_open_connections','64'),('p2p','laddr','"tcp://127.0.0.1:28656"'),('p2p','external_address','""'),
 ('p2p','persistent_peers','"'+peer+'@127.0.0.1:26656"'),('p2p','seeds','""'),('p2p','addr_book_strict','false'),('p2p','allow_duplicate_ip','true'),('p2p','pex','false'),('instrumentation','prometheus','false')]:
    update(c,section,key,value)
for section,key,value in [('','minimum-gas-prices','"0.025utpa"'),('api','enable','false'),('grpc','enable','false'),('grpc-web','enable','false')]:
    update(a,section,key,value)
assert tomllib.loads(c.read_text())['rpc']['laddr']=='tcp://127.0.0.1:28657'
PY
  runuser -u "$USER_RPC" -- "$BIN" genesis validate --home "$HOME_RPC"
  cat > "$UNIT" <<'EOF'
[Unit]
Description=TPA Chain dedicated TESTNET non-validator RPC node
After=network-online.target tpa-chain-node.service
Wants=network-online.target
ConditionPathExists=/var/lib/tpa-chain-rpc-testnet/config/genesis.json

[Service]
Type=simple
User=tpa-rpcnode
Group=tpa-rpcnode
ExecStartPre=/usr/bin/sha256sum -c /etc/tpa-rpc-testnet.sha256
ExecStart=/opt/tpa-chain/bin/tpachaind start --home /var/lib/tpa-chain-rpc-testnet
Restart=on-failure
RestartSec=15
KillSignal=SIGINT
TimeoutStopSec=90
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
PrivateDevices=true
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
RestrictSUIDSGID=true
ReadWritePaths=/var/lib/tpa-chain-rpc-testnet
UMask=0077
MemoryMax=2G
CPUQuota=150%
Nice=10
LimitNOFILE=8192

[Install]
WantedBy=multi-user.target
EOF
  printf '%s  %s\n%s  %s\n' "$GEN_SHA" "$HOME_RPC/config/genesis.json" "$BIN_SHA" "$BIN" > /etc/tpa-rpc-testnet.sha256
  chmod 0644 /etc/tpa-rpc-testnet.sha256 "$UNIT"
  systemctl daemon-reload
  echo 'PREPARED ONLY; existing validators unchanged. Use start after reviewing resources.'
  exit 0
fi
test -f "$UNIT"
test "$(awk '/MemAvailable:/{print $2}' /proc/meminfo)" -ge 2097152 || { echo 'Insufficient free RAM';exit 1; }
echo "$GEN_SHA  $HOME_RPC/config/genesis.json" | sha256sum -c -
systemctl start tpa-chain-rpc-testnet.service
systemctl is-active tpa-chain-rpc-testnet.service
echo 'Started dedicated TESTNET RPC on 127.0.0.1:28657; no public endpoint yet. Wait for synchronization, verify identity and zero voting power.'
