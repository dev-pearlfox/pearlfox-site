// Home page only: the page has three resting places at the top, section 1
// (the hero), section 2 (#company) and section 3 (#products). A scroll away
// from one glides to the next one in that direction (a flick or a long
// scroll, by wheel, touch or keyboard):
//   - DOWN: hero -> top of section 2 -> top of section 3, then normal scroll
//   - UP: from the top of section 3 or anywhere above it -> top of section 2
//     -> hero. Deeper inside section 3 (and below) scrolling stays normal.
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

  // The three resting places, top to bottom: hero, section 2, section 3.
  var stops = function () { return [0, topOf(section), topOf(products)]; };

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

  var glideTo = function (target) {
    var started = performance.now();
    gliding = true;
    hardUntil = started + MAX_LOCK_MS;
    calmUntil = started + QUIET_MS;
    window.scrollTo({ top: target, behavior: 'smooth' });
    var watch = function () {
      var now = performance.now();
      if (Math.abs(window.scrollY - target) <= 2 || now >= started + MAX_GLIDE_MS) {
        gliding = false;
        calmUntil = Math.max(calmUntil, now + COOLDOWN_MS);
        return;
      }
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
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
