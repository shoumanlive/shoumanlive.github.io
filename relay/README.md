# Shouman Live TikTok LIVE relay — private proof of concept

**Goal:** Mustafa starts a public TikTok LIVE from his phone as usual. The existing `site-live` webhook already marks him live and supplies the TikTok link. An **optional** HLS relay, when available, replaces the central clickable TikTok card with an inline video player in Arabic and English. No credentials, phone change, Jarvis edit, or paid service is required for the prototype.

## What this branch does

- Adds a browser HLS player with native Safari/iPhone playback and hls.js fallback for other compatible browsers.
- Only activates it for a TikTok live **when the existing `site-live` JSON explicitly provides a valid `relay_hls_url`**. All other cases preserve the existing behavior. Error, unreachable manifest, or unsupported playback returns to the TikTok link.
- Adds `relay/tiktok_live_relay.py`, a bounded test using the public `https://www.tiktok.com/@mustafa.shouman8/live` URL with yt-dlp and ffmpeg. The script **does not configure Oracle, publish a stream, or alter the existing webhook**.
- Keeps current Facebook and YouTube inline players unchanged.

## Local / private Oracle proof (NO public traffic)

1. Confirm permission to rebroadcast Mustafa's TikTok content and TikTok platform requirements. Do not use cookies, logins, geo-bypass, CAPTCHA bypass, or DRM circumvention.
2. Install existing-distribution `ffmpeg` and updated `yt-dlp` on Oracle (no new subscription needed).
3. Run `python3 relay/tiktok_live_relay.py --probe` during an actual public broadcast.
4. Only if probe succeeds, run `python3 relay/tiktok_live_relay.py --test --seconds 90 --output /tmp/shouman-relay-test`. Verify the HLS playlist and segments while ffmpeg is active; script deletes stale output on completion.
5. Do **not** open the test directory to the public Internet. This is a smoke test of URL extraction, stream continuity and codec compatibility, **not a production deployment**.
6. For production, run a supervised, monitored relay behind an HTTPS reverse proxy, provide CORS for `https://shoumanlive.com` as necessary, short/no caching on live playlists, and reliably delete the manifest as soon as the stream ends.

## Live status contract (future production)

The existing live status endpoint is already used by both editions:
`https://n8n-150-136-33-164.sslip.io/webhook/site-live`.

When `platform` is `tiktok`, a production relay can add:
```json
{
  "live": true,
  "platform": "tiktok",
  "url": "https://www.tiktok.com/@mustafa.shouman8/live",
  "relay_hls_url": "https://stream.shoumanlive.com/live/index.m3u8"
}
```
The browser accepts only HTTPS `.m3u8` on `shoumanlive.com`, its subdomains or the existing approved Oracle `sslip.io` hostname. **Never set `relay_hls_url` until an accessible HTTPS playlist is actually working.** It is optional. When missing, the current TikTok link remains. No change to the backend is required to preserve existing behavior.

## Limits / launch gates

- Public TikTok live extraction may fail or change without notice. TikTok's official embed player documentation is for **posts**, not guaranteed LIVE playback; no supported LIVE embed is assumed.
- Codec remuxing uses `-c copy` for low CPU consumption; some source codecs/containers may not play on all devices. Test actual source in iPhone Safari and desktop.
- A streaming relay is not free at scale just because it runs on Oracle. At 2 Mbps, 300 concurrent viewers require ~600 Mbps outgoing and ~270 GB per hour; 4,000 require ~8 Gbps and ~3.6 TB per hour. **No launch to all viewers before Oracle bandwidth and egress/cost limits are verified and load tests pass.**
- No connection to the Oracle host is available from the GitHub-only tooling used for this branch. Until the HTTPS media endpoint and status integration are deployed and verified, **the TikTok video is NOT playing inside the public site**.
- Keep current detection, Jarvis, publishing and fallback untouched until approved load testing.

Sources: yt-dlp TikTokLive extractor and hls.js documentation. Re-check current TikTok policies before any public retransmission.
