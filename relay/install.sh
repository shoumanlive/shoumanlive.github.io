#!/bin/bash
# Shouman Live relay: install, or "rollback". Run as root on jarvis-hq.
set -eu
H=https://n8n-150-136-33-164.sslip.io/healthz; N=/opt/n8n; D=/var/lib/shouman-relay
O=/opt/shouman-relay; S=/var/lib/ocarun/rt; B=/root/relay-backup
mkdir -p $B
[ -f $B/Caddyfile ] || cp -p $N/Caddyfile $N/docker-compose.yml $B/
ok(){ for i in $(seq 30); do [ "$(curl -s -m5 -o /dev/null -w '%{http_code}' $H)" = 200 ] && return 0; sleep 2; done; return 1; }
back(){ cat $B/Caddyfile > $N/Caddyfile; cat $B/docker-compose.yml > $N/docker-compose.yml
  cd $N; docker compose up -d --no-deps --force-recreate caddy; ok && echo ROLLED_BACK_OK; }
if [ "${1:-}" = rollback ]; then systemctl disable --now shouman-relay || true; back; exit; fi
id shouman-relay >/dev/null 2>&1 || useradd -r -M -d $D -s /usr/sbin/nologin shouman-relay
install -d $O $O/bin; install -d -o shouman-relay -g shouman-relay $D $D/hls $D/cache
install -m755 $S/ffmpeg $S/yt-dlp $O/bin/
install -m644 tiktok_live_relay.py relay_manager.py $O/
cat > /etc/systemd/system/shouman-relay.service <<X
[Unit]
Description=Shouman Live TikTok mirror
After=network-online.target docker.service
Wants=network-online.target
StartLimitIntervalSec=0
[Service]
User=shouman-relay
WorkingDirectory=$O
Environment=PATH=$O/bin:/usr/bin:/bin HOME=$D XDG_CACHE_HOME=$D/cache PYTHONDONTWRITEBYTECODE=1
ExecStart=/usr/bin/python3 $O/relay_manager.py --output $D/hls --port 8765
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
systemctl daemon-reload; systemctl enable --now shouman-relay
cat > $B/new.Caddyfile <<'X'
n8n-150-136-33-164.sslip.io {
  handle_path /shouman-live/* {
    root * /srv/shouman-live
    @other not path_regexp ^/(index\.m3u8|segment_[0-9]+\.ts)$
    respond @other 404
    header Access-Control-Allow-Origin https://shoumanlive.com
    header Cache-Control no-store
    header X-Content-Type-Options nosniff
    @ts path *.ts
    header @ts Content-Type video/mp2t
    file_server
  }
  handle {
    reverse_proxy n8n:5678
  }
}
X
docker run --rm -v $B/new.Caddyfile:/etc/caddy/Caddyfile:ro caddy:2-alpine \
  caddy validate --adapter caddyfile --config /etc/caddy/Caddyfile >$B/validate.log 2>&1 || { tail -2 $B/validate.log; exit 1; }
grep -q shouman-live $N/docker-compose.yml || sed -i "s#^\( *\)- ./caddy:/data#&\n\1- $D/hls:/srv/shouman-live:ro#" $N/docker-compose.yml
cd $N
docker compose config -q || { echo COMPOSE_BAD; back; exit 1; }
cat $B/new.Caddyfile > $N/Caddyfile
docker compose up -d --no-deps --force-recreate caddy 2>&1 | tail -1
if ok; then echo INSTALLED_OK; else echo HEALTH_FAILED; back; fi
systemctl is-active shouman-relay || true
docker ps --format '{{.Names}} {{.Status}}'
