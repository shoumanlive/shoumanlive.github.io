#!/bin/bash
# Install/upgrade ONLY the relay service on jarvis-hq; never rewrite Jarvis's
# Caddyfile or Compose project. "rollback" restores the preceding relay version.
set -Eeuo pipefail

H=https://n8n-150-136-33-164.sslip.io/healthz
N=/opt/n8n
D=/var/lib/shouman-relay
O=/opt/shouman-relay
S=/var/lib/ocarun/rt
B=/root/relay-backup/service
UNIT=/etc/systemd/system/shouman-relay.service
NAME=shouman-relay
SRC=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
snapshot=
changed=0

fail() { echo "ERROR: $*" >&2; return 1; }

health_ok() {
  local i code
  for i in $(seq 30); do
    code=$(curl -sS -m5 -o /dev/null -w '%{http_code}' "$H") || code=
    [[ $code == 200 ]] && return 0
    sleep 2
  done
  return 1
}

local_ok() {
  local i code
  for i in $(seq 15); do
    code=$(curl -sS -m2 -o /dev/null -w '%{http_code}' http://127.0.0.1:8765/index.m3u8) || code=
    if [[ $code == 200 || $code == 404 ]]; then
      systemctl is-active --quiet "$NAME" && return 0
    fi
    sleep 2
  done
  return 1
}

# Verify the existing gateway without modifying or restarting it. A new host
# must have the additive route and read-only mount configured by an operator.
preflight_gateway() (
  cd "$N"
  docker compose config -q
  local cid
  cid=$(docker compose ps -q caddy)
  [[ -n $cid && $cid != *$'\n'* ]] || fail "Expected one running Caddy container."
  docker inspect --format '{{json .Mounts}}' "$cid" |
    python3 -c 'import json, sys
mounts = json.load(sys.stdin)
if not any(m.get("Source") == sys.argv[1] and m.get("Destination") == "/srv/shouman-live" and m.get("RW") is False for m in mounts):
    sys.exit("Existing read-only HLS mount missing; configure it manually first.")' "$D/hls"
  docker compose exec -T caddy caddy validate --adapter caddyfile --config /etc/caddy/Caddyfile
  docker compose exec -T caddy caddy adapt --adapter caddyfile --config /etc/caddy/Caddyfile |
    python3 -c 'import json, sys
def contains_route(x):
    if isinstance(x, dict):
        if any("/shouman-live/*" in m.get("path", []) for m in x.get("match", []) if isinstance(m, dict)):
            return True
        return any(contains_route(v) for v in x.values())
    if isinstance(x, list):
        return any(contains_route(v) for v in x)
    return False
if not contains_route(json.load(sys.stdin)):
    sys.exit("Existing /shouman-live/* route missing; configure it manually first.")'
  health_ok || fail "Jarvis/n8n health check failed before installation."
)

managed_files() {
  FILES=("$O/bin/ffmpeg" "$O/bin/yt-dlp" "$O/tiktok_live_relay.py" "$O/relay_manager.py" "$UNIT")
}

take_snapshot() {
  local i
  snapshot=$(mktemp -d "$B/snapshot.XXXXXXXX")
  managed_files
  for i in "${!FILES[@]}"; do
    if [[ -f ${FILES[i]} ]]; then cp -p -- "${FILES[i]}" "$snapshot/$i"; fi
  done
  if systemctl is-active --quiet "$NAME"; then touch "$snapshot/active"; fi
  if systemctl is-enabled --quiet "$NAME"; then touch "$snapshot/enabled"; fi
  # Do not claim ownership of an unrelated unit installed outside our path.
  if [[ ! -f $UNIT && ( -f $snapshot/active || -f $snapshot/enabled ) ]]; then
    fail "An existing relay service is managed outside $UNIT."
  fi
  touch "$snapshot/complete"
}

restore_snapshot() {
  local dir=$1 i rc=0
  [[ -f $dir/complete ]] || { echo "Invalid relay backup: $dir" >&2; return 1; }
  managed_files
  # Stop/disable the version we installed before restoring old files.
  if [[ -f $UNIT ]]; then systemctl disable --now "$NAME" || rc=1; fi
  for i in "${!FILES[@]}"; do
    if [[ -f $dir/$i ]]; then
      mkdir -p -- "$(dirname -- "${FILES[i]}")" &&
        cp -p -- "$dir/$i" "${FILES[i]}" || rc=1
    else
      rm -f -- "${FILES[i]}" || rc=1
    fi
  done
  systemctl daemon-reload || rc=1
  if [[ -f $dir/enabled ]]; then systemctl enable "$NAME" || rc=1; fi
  if [[ -f $dir/active ]]; then systemctl start "$NAME" || rc=1; fi
  health_ok || rc=1
  return "$rc"
}

finish() {
  local rc=$1
  trap - EXIT
  if (( rc != 0 && changed )); then
    echo "Installation failed; restoring the preceding relay service." >&2
    if restore_snapshot "$snapshot"; then
      echo "ROLLED_BACK_OK (installation still failed)" >&2
    else
      echo "ROLLBACK_FAILED: inspect backup $snapshot" >&2
    fi
  fi
  exit "$rc"
}

write_unit() {
  cat > "$UNIT" <<X
[Unit]
Description=Shouman Live TikTok mirror
After=network-online.target docker.service
Wants=network-online.target
StartLimitIntervalSec=0
[Service]
User=$NAME
WorkingDirectory=$O
Environment=PATH=$O/bin:/usr/bin:/bin HOME=$D XDG_CACHE_HOME=$D/cache PYTHONDONTWRITEBYTECODE=1
ExecStart=/usr/bin/python3 $O/relay_manager.py --output $D/hls --port 8765
ExecStopPost=/usr/bin/python3 $O/relay_manager.py --output $D/hls --cleanup-only
Restart=always
RestartSec=20
UMask=0022
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=$D
MemoryMax=768M
CPUQuota=80%
TasksMax=100
TimeoutStopSec=15
[Install]
WantedBy=multi-user.target
X
  chmod 644 -- "$UNIT"
}

install_relay() {
  preflight_gateway
  [[ -x $S/ffmpeg && -x $S/yt-dlp ]] || fail "Missing relay binaries in $S"
  take_snapshot
  changed=1
  trap 'finish "$?"' EXIT
  # Stop any old writer before replacing its files or purging the HLS directory.
  if [[ -f $UNIT ]]; then systemctl stop "$NAME"; fi
  id "$NAME" >/dev/null 2>&1 || useradd -r -M -d "$D" -s /usr/sbin/nologin "$NAME"
  install -d "$O" "$O/bin"
  install -d -o "$NAME" -g "$NAME" "$D" "$D/hls" "$D/cache"
  install -m755 "$S/ffmpeg" "$S/yt-dlp" "$O/bin/"
  install -m644 "$SRC/tiktok_live_relay.py" "$SRC/relay_manager.py" "$O/"
  # Purge old files even if the new service cannot start.
  runuser -u "$NAME" -- /usr/bin/python3 "$O/relay_manager.py" --output "$D/hls" --cleanup-only
  write_unit
  systemctl daemon-reload
  systemctl enable "$NAME"
  # enable --now does not restart a running unit after an upgrade.
  systemctl restart "$NAME"
  local_ok || fail "Relay listener did not become healthy."
  health_ok || fail "Jarvis/n8n health check failed after installation."
  printf '%s\n' "$snapshot" > "$B/last.tmp"
  mv -f -- "$B/last.tmp" "$B/last"
  changed=0
  echo INSTALLED_OK
}

main() {
  [[ $EUID == 0 ]] || fail "Run as root on the authorized relay host."
  [[ $# -le 1 && ( ${1:-install} == install || ${1:-install} == rollback ) ]] || fail "Usage: bash install.sh [install|rollback]"
  umask 077
  mkdir -p -- "$B"
  chmod 700 -- "$B"
  exec 9>"$B/install.lock"
  flock -n 9 || fail "Another relay installation is running."
  if [[ ${1:-install} == rollback ]]; then
    [[ -f $B/last ]] || fail "No service rollback snapshot; the existing gateway remains untouched."
    local previous
    IFS= read -r previous < "$B/last"
    [[ $previous == "$B"/snapshot.* && -d $previous ]] || fail "Invalid rollback snapshot."
    restore_snapshot "$previous" || fail "Relay rollback failed; inspect $previous"
    rm -f -- "$B/last"
    echo ROLLED_BACK_OK
  else
    install_relay
  fi
}
if [[ ${BASH_SOURCE[0]} == "$0" ]]; then main "$@"; fi
