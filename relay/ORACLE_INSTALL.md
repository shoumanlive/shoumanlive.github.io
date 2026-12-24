# Oracle relay installation (requires authorized server shell)

> **Prior operator-reported status, 2026-12-24:** the preceding relay version was installed on jarvis-hq. The current revision is not deployed.
> Stream address: `https://n8n-150-136-33-164.sslip.io/shouman-live/index.m3u8` (404 when nobody is live).
> The gateway serves the HLS folder read-only; the relay itself listens on loopback only.
> The live-status answer adds `relay_hls_url` only when that playlist is present, fresh and has segments.
> Verified: 60-second private capture of a real live, and a test clip through the public HTTPS address.
> NOT verified yet: a real live playing on the website, and iPhone Safari. Keep the PR a draft until then.

This runbook includes the preceding operator-reported installation status. The hardened service installer in this revision has **not** been run on Oracle. Existing Oracle instance, website and Jarvis must remain operational. Do not run production broadcasting until we have permission to rebroadcast and verified Oracle egress/bandwidth limits.

## Requirements

- Existing Oracle Linux/Ubuntu host with outbound TikTok access, Python 3.10+, ffmpeg, a current yt-dlp executable.
- A dedicated, non-root service account (for example `shouman-relay`).
- The contents of this repository available under `/opt/shoumanlive`, read-only to the service user.
- A **dedicated** service-owned directory `/var/lib/shouman-relay/hls` with permissions appropriate for the dedicated service and the existing read-only Caddy mount; never use an n8n or Jarvis data directory. Prefer a volatile HLS directory for a fresh deployment so stale segments cannot survive a host power loss.
- HTTPS reverse proxy/DNS for a controlled stream host such as `stream.shoumanlive.com`. Do not reconfigure the n8n proxy blindly or overwrite its routes.
- Ensure any rights and TikTok platform requirements for restreaming are met.

## Private validation first

During an actual PUBLIC Mustafa TikTok live:
```bash
python3 relay/tiktok_live_relay.py --probe
python3 relay/tiktok_live_relay.py --test --seconds 90 --output /tmp/shouman-relay-test
```
The test never opens an Internet listener and deletes the temporary HLS output when it stops.

If the probe works, a supervised service can run:
```bash
python3 relay/relay_manager.py --output /var/lib/shouman-relay/hls --port 8765
```
The manager follows the existing `site-live` signal every 15 seconds; only Mustafa's public TikTok LIVE link starts a relay. It stops when the stream ends, leaves Facebook alone, retries source failures, and serves **only on 127.0.0.1:8765**. Check `curl -I http://127.0.0.1:8765/index.m3u8` during a broadcast.

For the existing jarvis-hq deployment, after private tests pass, an authorized operator may run `sudo bash relay/install.sh` from the repository. The script validates the existing Caddy configuration and running read-only HLS mount, checks n8n health before and after the upgrade, snapshots the old relay files/unit/state, and explicitly restarts the relay. It **never edits, recreates or restarts Caddy or Docker Compose**. A failed upgrade returns a nonzero exit even if rollback succeeded; it attempts to restore the old relay service. `sudo bash relay/install.sh rollback` restores only the preceding service snapshot, not old n8n configuration. A fresh host requires an operator to configure an additive /shouman-live/* route and read-only mount before running this installer. Review and validate those edits separately; do not replace the existing Caddyfile.

For alternative private deployments, adapt `relay/shouman-relay.service.example` to the real account and filesystem paths. The manager removes stale HLS files before opening the listener; the unit also invokes cleanup when it stops or fails. A persistent directly mounted HLS directory can briefly expose old files following a hard host power loss before the service starts; use volatile storage or a freshness-gated reverse proxy for that deployment scenario.

## HTTPS gateway (separate vhost, never the existing Jarvis or n8n vhosts)

Configure `stream.shoumanlive.com` DNS to the existing Oracle host **only after verifying capacity**; issue a TLS certificate using the site's existing certificate tool. Example Nginx location inside that vhost:

```nginx
location /live/ {
    proxy_pass http://127.0.0.1:8765/;
    proxy_read_timeout 20s;
    proxy_buffering off;
    # The relay already sets Cache-Control, CORS and nosniff headers.
}
```

DO NOT publish this vhost until actual origin egress, concurrent viewers, traffic cost and phone browser playback have been tested. The source can have codec issues. Use a CDN only with explicit owner approval if scaling later requires one.

## Existing live API and fallback

There is **no change to Jarvis news publishing**. The existing webhook still reports `live`, `platform`, and `url`. For the inline player, append one *optional* field to the existing TikTok live response **only when the HTTPS manifest is healthy**:

`"relay_hls_url":"https://stream.shoumanlive.com/live/index.m3u8"`

When the field is absent, both language versions show the existing TikTok opening card. If playback errors, they return to that same card. The repo PR is draft until the Oracle relay and live-status field have been deployed and verified.

## Verification and safety gates

1. 90-second public live URL probe succeeds.
2. Local-only HLS serves playable video and audio and stops cleanly when he goes offline.
3. HTTPS origin and CORS confirmed; avoid cross-origin mixed content.
4. iPhone Safari and desktop playback tested; fallback to TikTok link works.
5. Low-concurrency test, compute and 5–10 Mbps/100 viewer-style bandwidth accounting, real Oracle charges verified.
6. Confirm permission to rebroadcast from TikTok and applicable rules.
7. Only then review and merge the draft PR, and add the status field to the existing webhook. Never merge while assuming the origin is deployed.

**Cost sanity check:** At 2 Mbps per viewer, 300 simultaneous viewers use about 600 Mbps and 270 GB per hour; 4,000 use about 8 Gbps and 3.6 TB per hour. These numbers are estimates, not Oracle capacity claims.

