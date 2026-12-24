/* Dec 24, 2026 (owner: the sliding bar made people dizzy): the top breaking bar, Arabic and English.
   One headline appears whole, stays long enough to read, then the next one replaces it. Nothing slides.
   No arrows and no pause button; it waits quietly while a reader points at, touches or tabs to the headline.
   Long headlines take two lines and the text shrinks a little until all of it fits. */
(function () {
  'use strict';
  window.shoumanFlash = function (box, make) {
    var entries = [], keys = [], index = 0, timer = null, hold = false;
    // About a third of a second a word: 4.5 seconds for a short headline, 8 at the most.
    function stay(text) { return Math.min(8000, Math.max(4500, 1800 + text.trim().split(/\s+/).length * 330)); }
    function fit() {
      var a = box.firstElementChild; if (!a || !box.clientWidth) return;
      a.style.fontSize = '';
      var full = parseFloat(getComputedStyle(a).fontSize), size;
      function lines() { return Math.round(a.getBoundingClientRect().height / parseFloat(getComputedStyle(a).lineHeight)); }
      function fits() { return a.getBoundingClientRect().height <= box.clientHeight - 5; }
      // Two lines first; only a very long headline goes to three, and never past the edge of the bar.
      for (size = full; size >= 14; size -= 0.5) { a.style.fontSize = size + 'px'; if (lines() <= 2 && fits()) return; }
      for (size = full; size > 11; size -= 0.5) { a.style.fontSize = size + 'px'; if (fits()) return; }
    }
    function show() {
      clearTimeout(timer);
      if (!entries.length) return;
      var a = make(entries[index]);
      box.replaceChildren(a); fit(); wait(a.textContent);
    }
    function wait(text) {
      clearTimeout(timer);
      if (entries.length < 2) return;
      timer = setTimeout(function () {
        if (document.hidden || hold || document.querySelector('dialog[open]')) { wait(text); return; }
        index = (index + 1) % entries.length; show();
      }, stay(text));
    }
    box.addEventListener('pointerenter', function () { hold = true; });
    ['pointerleave', 'pointerup', 'pointercancel'].forEach(function (n) {
      box.addEventListener(n, function (e) { if (n !== 'pointerup' || e.pointerType !== 'mouse') hold = false; });
    });
    box.addEventListener('focusin', function (e) { if (e.target.matches(':focus-visible')) hold = true; });
    box.addEventListener('focusout', function () { hold = false; });
    if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(box);
    else window.addEventListener('resize', fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    return function (next, keyOf) {
      var fresh = next.map(keyOf);
      if (fresh.length === keys.length && fresh.every(function (k, i) { return k === keys[i]; })) return;
      // Keep the headline being read when newer stories arrive.
      var keep = fresh.indexOf(keys[index]);
      entries = next; keys = fresh;
      if (keep >= 0) { index = keep; wait(box.textContent); return; }
      index = 0; hold = false; show();
    };
  };
})();
