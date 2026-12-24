const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('assets/live-relay-player.js', 'utf8');
const browser = {window: {}, document: {}, URL, setTimeout, clearTimeout};
vm.runInNewContext(source, browser, {filename: 'live-relay-player.js'});
const relay = browser.window.ShoumanLiveRelay;
assert.ok(relay && typeof relay.mount === 'function');
assert.equal(relay.normalize('https://stream.shoumanlive.com/live/index.m3u8'),
             'https://stream.shoumanlive.com/live/index.m3u8');
for (const bad of [
  'http://stream.shoumanlive.com/live/index.m3u8',
  'https://attacker.example/live/index.m3u8',
  'https://stream.shoumanlive.com/live/other.mp4',
  'javascript:alert(1)',
  'https://user:pass@shoumanlive.com/live/index.m3u8'
]) assert.equal(relay.normalize(bad), null, 'Untrusted stream URL should fail: ' + bad);

const ar = fs.readFileSync('assets/broadcast.js', 'utf8');
const en = fs.readFileSync('assets/english-site.js', 'utf8');
const home = fs.readFileSync('home.html', 'utf8');
const enHome = fs.readFileSync('en/index.html', 'utf8');

for (const [label, content] of [['Arabic live', ar], ['English live', en]]) {
  assert.match(content, /relay_hls_url/, label + ' must use opt-in live status');
  assert.match(content, /ShoumanLiveRelay\.mount/, label + ' must use shared player');
  assert.match(content, /ShoumanLiveRelay\?\.clear/, label + ' must clear old player');
}
for (const [label, html, script] of [
  ['Arabic', home, './assets/broadcast.js'],
  ['English', enHome, '/assets/english-site.js']
]) {
  const shared = html.indexOf('live-relay-player.js'), original = html.indexOf(script);
  assert.ok(shared > 0 && original > shared, label + ' player must load first');
}
assert.match(ar, /liveCard\(name, label, url\.href, data\.photo\)/);
assert.match(en, /window\.open\(v\.url/);
console.log('PASS: optional relay URL validation, bilingual integration and existing TikTok fallback');

require("./test_player_teardown.cjs");
