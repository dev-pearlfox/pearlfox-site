// Home page only: the page has three resting places at the top, section 1
// (the hero), section 2 (#company) and section 3 (#products). A scroll away
// from one glides to the next one in that direction (a flick or a long
// scroll, by wheel, touch or keyboard):
//   - DOWN: hero -> top of section 2 -> top of section 3 (-> product 2 -> product 3 when the
//     section 3 scroll pin is on, then the last screen with what PearlFox does + Get in touch + footer), then normal scroll
//   - UP: from product 3 / product 2 / the top of section 3 (or anywhere above) one place at a
//     time -> section 2 -> hero. Below the last place scrolling stays normal.
//
// Kept in its own file ON PURPOSE. shared.js holds the scroll-driven logo
// handoff (the Heart in CLAUDE.md) and must not be edited for this. This file
// never moves the logo and never adds scroll-snap to #company or #products.
// The logo flight is driven purely by scroll position, so the glide from
// section 2 to section 3 simply scrolls the page and the logo flies by
// itself; the top of section 3 (just under the nav) is where it is docked.
(function () {
  'use strict';

  var section = document.getElementById('company');
  var products = document.getElementById('products');
  if (!section || !products || !document.querySelector('header.hero')) return;

  // People who ask for less motion get normal scrolling.
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var MAX_GLIDE_MS = 1600;   // safety: the glide itself never runs longer than this
  var MAX_LOCK_MS = 4500;    // safety: input is never locked longer than this in total
  var COOLDOWN_MS = 300;     // always swallow input for at least this long after arriving
  var QUIET_MS = 180;        // one swipe = one gesture: input unlocks only after this long with NO wheel/key events
  var TOUCH_MIN_PX = 12;     // a swipe shorter than this is just a tap
  var gliding = false;       // a glide is in progress
  var hardUntil = 0;         // absolute end of the lock (safety)
  var calmUntil = 0;         // the lock holds until this time, pushed back by every swallowed event
  var touchStartY = null;
  var gestureTaken = false;   // this swipe already started a glide: swallow the rest of it

  var navHeight = function () {
    var nav = document.querySelector('nav');
    return nav ? nav.getBoundingClientRect().height : 64;
  };

  // Where a section starts, measured live (never hardcoded), just under the nav.
  var topOf = function (el) {
    return Math.round(el.getBoundingClientRect().top + window.scrollY - navHeight());
  };

  // Section 3 may sit inside the scroll-pin wrapper .ap-pin (home-product-picker.js). While it is
  // pinned the section itself is stuck at the nav line, so its live position says nothing; the
  // wrapper never sticks and starts exactly where the section naturally starts. (Without this, a
  // scroll up inside the pin would glide away to section 2 instead of scrolling back through 3, 2, 1.)
  var products3 = (products.closest && products.closest('.ap-pin')) || products;

  // While the scroll pin is on (home-product-picker.js sets .ap-pin-on and --ap-run / --ap-pin-top
  // on the wrapper), products 2 and 3 are two more resting places inside section 3: the middle of
  // their thirds of the runway, the same spots the picker's numbers scroll to. So one flick takes
  // you from product 1 to 2, and the next one from 2 to 3, exactly like hero -> section 2 -> section 3
  // (owner, 2026-12-05). No pin (phone, short window, reduced motion) = no extra places.
  var pinStops = function () {
    if (products3 === products || !products3.classList.contains('ap-pin-on')) return [];
    var run = parseFloat(products3.style.getPropertyValue('--ap-run'));
    var pinTop = parseFloat(products3.style.getPropertyValue('--ap-pin-top'));
    if (!(run > 0) || isNaN(pinTop)) return [];
    var start = products3.getBoundingClientRect().top + window.scrollY - pinTop;   // scroll position where the pin starts
    return [Math.round(start + run / 2), Math.round(start + run * 5 / 6)];
  };

  // The last stop (owner, 2026-12-05): after product 3 the next flick lands on .home-end (what PearlFox does,
  // Get in touch, footer), which CSS makes one screen tall while the pin is on. It never goes past the end of
  // the page. Only with the pin on: on a phone section 3 is long and has to scroll normally.
  var endStop = function () {
    var end = document.querySelector('.home-end');
    if (!end || products3 === products || !products3.classList.contains('ap-pin-on')) return [];
    var last = document.documentElement.scrollHeight - window.innerHeight;
    return [Math.max(0, Math.min(topOf(end), last))];
  };

  // The resting places, top to bottom: hero, section 2, section 3 (= product 1), products 2 and 3, then the end, when pinned.
  var stops = function () { return [0, topOf(section), topOf(products3)].concat(pinStops(), endStop()); };

  // Where to glide for a scroll in this direction (1 = down, -1 = up), or null
  // when the scroll should stay normal (below the top of section 3 going down,
  // or inside section 3 and below going up).
  var glideTarget = function (direction) {
    var y = window.scrollY;
    var all = stops();
    if (direction > 0) {
      for (var i = 0; i < all.length; i++) if (all[i] > y + 4) return all[i];
      return null;
    }
    if (y > all[all.length - 1] + 4) return null;
    for (var j = all.length - 1; j >= 0; j--) if (all[j] < y - 2) return all[j];
    return null;
  };

  // The glide is scrolled by THIS file, one step per frame, not by the browser's own smooth scroll
  // (owner, 2026-12-06: the flying logo was not smooth enough from section 2 to 3). The browser's
  // smooth scroll runs on a separate thread, so the page was painted at a scroll position a frame
  // or more AHEAD of the one the logo code (shared.js, scroll-driven) had just read: the logo was
  // drawn off its path by tens of pixels, a different amount every frame. Here the scroll position
  // is set inside the frame, before shared.js reads it, so both always use the same value.
  // The timing copies the browser's own glide (measured, so the speed you approved is unchanged):
  // cubic-bezier(0.37, 0.08, 0.01, 0.955), 260 ms + 0.225 ms per px (553 px = 384 ms, 1000 px = 485 ms).
  var EASE = { x1: 0.37, y1: 0.08, x2: 0.01, y2: 0.955 };
  var GLIDE_BASE_MS = 260, GLIDE_MS_PER_PX = 0.225;
  var easeAt = function (x) {
    var lo = 0, hi = 1, t = 0.5, i;
    for (i = 0; i < 24; i++) {
      t = (lo + hi) / 2;
      var bx = 3 * (1 - t) * (1 - t) * t * EASE.x1 + 3 * (1 - t) * t * t * EASE.x2 + t * t * t;
      if (bx < x) lo = t; else hi = t;
    }
    return 3 * (1 - t) * (1 - t) * t * EASE.y1 + 3 * (1 - t) * t * t * EASE.y2 + t * t * t;
  };

  var glideTo = function (target) {
    var started = performance.now();
    var from = window.scrollY;
    var duration = Math.min(MAX_GLIDE_MS, GLIDE_BASE_MS + GLIDE_MS_PER_PX * Math.abs(target - from));
    gliding = true;
    hardUntil = started + MAX_LOCK_MS;
    calmUntil = started + QUIET_MS;
    // 'instant': the page has CSS scroll-behavior:smooth, which would smooth every step again.
    var jump = function (y) { window.scrollTo({ top: y, behavior: 'instant' }); };
    var step = function () {
      var now = performance.now();
      var done = (now - started) >= duration;
      jump(done ? target : from + (target - from) * easeAt((now - started) / duration));
      if (done) {
        gliding = false;
        calmUntil = Math.max(calmUntil, now + COOLDOWN_MS);
        return;
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  // Locked while gliding, and afterwards until the input has gone quiet. A
  // trackpad swipe keeps firing wheel events for a second or more after the
  // finger lifts (momentum); every one swallowed here pushes the unlock back,
  // so the tail of the swipe can never start a second glide or scroll the page.
  var locked = function () {
    var now = performance.now();
    return now < hardUntil && (gliding || now < calmUntil);
  };

  // One decision point for wheel, touch and keys. Returns true if it took over.
  var handle = function (event, direction) {
    if (locked()) {
      event.preventDefault();
      calmUntil = Math.max(calmUntil, performance.now() + QUIET_MS);
      return true;
    }
    var target = glideTarget(direction);
    if (target === null) return false;
    event.preventDefault();
    glideTo(target);
    return true;
  };

  var typing = function () {
    var el = document.activeElement;
    if (!el) return false;
    var tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
  };

  window.addEventListener('wheel', function (e) {
    if (e.ctrlKey || e.deltaY === 0) return;                  // pinch zoom / sideways
    handle(e, e.deltaY > 0 ? 1 : -1);
  }, { passive: false });

  window.addEventListener('touchstart', function (e) {
    touchStartY = e.touches.length === 1 ? e.touches[0].clientY : null;
    gestureTaken = false;
  }, { passive: true });

  window.addEventListener('touchmove', function (e) {
    // Without this the rest of the swipe scrolls natively on top of the glide.
    if (gestureTaken) { if (e.cancelable) e.preventDefault(); return; }
    if (touchStartY === null) return;
    var moved = touchStartY - e.touches[0].clientY;           // positive = finger up = page down
    if (locked()) { e.preventDefault(); return; }
    if (Math.abs(moved) < TOUCH_MIN_PX) return;
    if (handle(e, moved > 0 ? 1 : -1)) {                      // one glide per gesture
      touchStartY = null;
      gestureTaken = true;
    }
  }, { passive: false });

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || typing()) return;
    var direction = 0;
    if (e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) direction = 1;
    if (e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) direction = -1;
    if (direction) handle(e, direction);
  });
})();
