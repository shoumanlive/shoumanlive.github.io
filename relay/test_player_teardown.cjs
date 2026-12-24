const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// No network, no real media. Track native Safari player lifecycle calls.
class Element {
  constructor(tag) {
    this.tag = tag; this.children = []; this.attrs = {}; this.events = {};
    this.paused = true; this.seekable = { length: 0 };
    this.classList = { add() {}, remove() {} };
  }
  setAttribute(name, value) { this.attrs[name] = value; }
  removeAttribute(name) {
    delete this.attrs[name];
    if (name === 'src') delete this.src;
  }
  addEventListener(name, cb) { (this.events[name] ||= []).push(cb); }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  canPlayType() { return 'maybe'; }
  play() { this.paused = false; this.plays = (this.plays || 0) + 1; return Promise.resolve(); }
  pause() { this.paused = true; }
  load() { this.loads = (this.loads || 0) + 1; }
}
const created = [], timers = new Map(), listeners = new Set();
let id = 0;
const window = {
  addEventListener(_name, fn) { listeners.add(fn); },
  removeEventListener(_name, fn) { listeners.delete(fn); }
};
const document = {
  documentElement: { lang: 'en' }, hidden: false,
  createElement(tag) { const node = new Element(tag); created.push(node); return node; },
  createElementNS(_ns, tag) { return this.createElement(tag); }
};
const clock = cb => { timers.set(++id, cb); return id; };
const cancel = key => timers.delete(key);
vm.runInNewContext(fs.readFileSync('assets/live-relay-player.js', 'utf8'),
  { window, document, URL, navigator: { userAgent: 'Safari' }, matchMedia: () => ({ matches: false }),
    setTimeout: clock, setInterval: clock, clearTimeout: cancel, clearInterval: cancel });
const relay = window.ShoumanLiveRelay;
const url = 'https://stream.shoumanlive.com/live/index.m3u8';
const holder = new Element('div');
holder.parentElement = new Element('section');
assert.equal(relay.mount(holder, url, () => {}), true);
const first = created.find(node => node.tag === 'video');
assert.equal(first.paused, false);
assert.equal(first.src, url);
assert.equal(first.loads, 1);
assert.equal(listeners.size, 1);
relay.clear();
assert.equal(first.paused, true);
assert.equal(first.muted, true);
assert.equal(first.autoplay, false);
assert.equal(first.src, undefined);
assert.equal(first.loads, 2);
assert.equal(listeners.size, 0);
assert.equal(timers.size, 0);
relay.clear();
assert.equal(first.loads, 2, 'Repeated teardown must be harmless');
relay.mount(holder, url, () => {});
const second = created.filter(node => node.tag === 'video')[1];
relay.mount(holder, url, () => {});
assert.equal(second.paused, true, 'Remount must stop previous video');
assert.equal(second.src, undefined);
relay.clear();
assert.equal(listeners.size, 0);
console.log('PASS: native HLS pauses, unloads, cancels timers/listeners and clears on remount');
