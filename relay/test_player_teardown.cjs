const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// No network, no real media. Track native Safari player lifecycle calls.
class Element {
  constructor(tag) {
    this.tag = tag; this.children = []; this.attrs = {}; this.events = {};
    this.style = { setProperty() {} }; this.paused = true; this.seekable = { length: 0 };
    const classes = new Set();
    this.classList = { add(...names) { names.forEach(x => classes.add(x)); },
      remove(...names) { names.forEach(x => classes.delete(x)); }, contains(name) { return classes.has(name); } };
    this.rect = { top: 100, bottom: 400 };
  }
  setAttribute(name, value) { this.attrs[name] = value; }
  removeAttribute(name) {
    delete this.attrs[name];
    if (name === 'src') delete this.src;
  }
  addEventListener(name, cb) { (this.events[name] ||= []).push(cb); }
  getBoundingClientRect() { return this.rect; }
  getContext() { return { drawImage() {} }; }
  emit(name) { for (const cb of this.events[name] || []) cb(); }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  canPlayType() { return 'maybe'; }
  play() { this.paused = false; this.plays = (this.plays || 0) + 1; return Promise.resolve(); }
  pause() { this.paused = true; }
  load() { this.loads = (this.loads || 0) + 1; }
}
const created = [], timers = new Map(), listeners = new Set();
let id = 0;
const byEvent = new Map();
const window = {
  innerHeight: 800,
  addEventListener(name, fn) { listeners.add(fn); byEvent.set(name, fn); },
  removeEventListener(name, fn) { listeners.delete(fn); byEvent.delete(name); }
};
const document = {
  documentElement: { lang: 'en' }, hidden: false,
  addEventListener() {}, removeEventListener() {}, querySelectorAll() { return []; },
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
assert.equal(listeners.size, 2);
assert.equal(first.disablePictureInPicture, false);
first.emit('playing');
assert.equal(holder.classList.contains('sl-floating'), false);
holder.parentElement.rect = {top: -600, bottom: -10};
byEvent.get('scroll')();
assert.equal(holder.classList.contains('sl-floating'), true);
assert.equal(created.filter(node => node.tag === 'video').length, 1, 'Floating must not create another video');
assert.equal(first.loads, 1, 'Floating must not reload the active source');
const dismiss = created.find(node => node.attrs['aria-label'] === 'Close floating player');
dismiss.onclick({stopPropagation() {}});
assert.equal(holder.classList.contains('sl-floating'), false);
assert.equal(first.paused, true);
first.play(); first.emit('playing');
assert.equal(holder.classList.contains('sl-floating'), false, 'Dismissed player stays inline until the viewer returns');
holder.parentElement.rect = {top: 200, bottom: 450};
byEvent.get('scroll')();
assert.equal(holder.classList.contains('sl-floating'), false);
holder.parentElement.rect = {top: -600, bottom: -10};
byEvent.get('scroll')();
assert.equal(holder.classList.contains('sl-floating'), true);
relay.clear();
assert.equal(holder.classList.contains('sl-floating'), false);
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
let failed = 0;
relay.mount(holder, url, () => failed++);
const stalled = created.filter(node => node.tag === 'video').at(-1);
stalled.readyState = 2;
const [startupId, startup] = [...timers.entries()].at(-1);
timers.delete(startupId);
startup(); // A decoded frame with no initial playback must not hang forever.
assert.equal(failed, 1);
assert.equal(stalled.src, undefined);
relay.clear();
assert.equal(timers.size, 0);
console.log('PASS: floating keeps one active video; native HLS unloads, cancels timers/listeners and clears on remount');
