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
  // A NEW swipe pushing in while the old one is still coasting (owner, 2026-12-06, Windows touchpad: "I scroll 5 times and
  // only then does it react once"). A touchpad keeps sending wheel events for a second or more after the finger lifts, and
  // every one swallowed above pushes the lock back, so a second swipe that starts inside that tail was swallowed too, and
  // so on until the 4.5 s safety. The tail only ever FADES, so the average size of its newest events is never bigger than the
  // average of the ones just before; a deliberate swipe ramps up, and soon is. (AVERAGES, not single events: a real tail is
  // jittery, and one big event in it must not look like a new swipe: tested with +-50% noise.) An event that turns the other way
  // counts too. Either is let through as a new gesture, once the page has settled from the last glide. One flick is still one
  // glide: its own tail never grows.
  var NEW_SWIPE_MIN_PX = 12;    // smaller events are never taken for a new swipe (tail noise)
  var NEW_SWIPE_RATIO = 2;      // newest events must average this many times the ones before them
  var NEWEST_MS = 70, RECENT_MS = 220, MIN_EVENTS = 3;   // 'newest' = the last NEWEST_MS; 'before' = the rest of RECENT_MS; each needs MIN_EVENTS
  var SETTLE_MS = 250;          // after a glide arrives: the swipe that started it has finished ramping up by now
  var arrivedAt = 0;            // when the last glide arrived
  var recentWheel = [];         // {t, d}: the last few wheel events, whatever happened to them
  var lastSign = 0;
  // THE TAIL THAT GOES QUIET (owner, 2026-12-06, Windows: "from section 2 it reaches section 3 / product 1 and goes straight on to
  // product 2"). A touchpad tail can pause for longer than the lock holds, then trickle on. That trickle used to count as a brand
  // new scroll and glided on one more place. A genuinely new scroll is as strong as the swipe before it (or ramps up, see above); a
  // tail is far weaker. So for a while after arriving, a weak event that is not a ramp-up is the old swipe's tail: swallowed.
  var TAIL_GUARD_MS = 2000;     // after a glide arrives, weak events are taken for the tail this long
  var TAIL_WEAK_RATIO = 0.5;    // 'weak' = under this fraction of the strongest event of the swipe just before
  var SWIPE_GAP_MS = 1500;      // events further apart than this are different swipes (the 'strongest' starts again)
  var peakPx = 0, lastPx = 0, lastWheelAt = 0;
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
  // (owner, 2026-12-05). No pin (tablet, short window, reduced motion) = no extra places. Phones pin too since 2026-12-07.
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
  // the page. Only with the pin on (phones included since 2026-12-07).
  var endStop = function () {
    var end = document.querySelector('.home-end');
    if (!end || products3 === products || !products3.classList.contains('ap-pin-on')) return [];
    var last = document.documentElement.scrollHeight - window.innerHeight;
    return [Math.max(0, Math.min(topOf(end), last))];
  };

  // The resting places, top to bottom: hero, section 2, section 3 (= product 1), products 2 and 3, then the end, when pinned.
  var stops = function () { return [0, topOf(section), topOf(products3)].concat(pinStops(), endStop()); };

  // PHONES: the snap area has NO native touch scrolling (owner, 2026-12-07: "large speed swipe ... try to go at end ... small or huge
  // swipe will act as one swipe only"). A browser fling is its own scroll, and once it has started the page's preventDefault is
  // ignored, so a hard swipe carried on past the stop (tested: up to ~100px past it, and on a real phone it can run on). While the
  // page is above its last resting place (hero ... last stop) CSS (home-phone-products.css) sets touch-action:none on <html>, so the
  // browser never scrolls by itself there; the only way to move is this file's glide, one stop per swipe, however big or fast.
  // From the last stop down (about / contact / footer) scrolling is normal again. Desktop and tablet never get the class.
  var phoneMq = window.matchMedia ? window.matchMedia('(max-width: 720px)') : null;
  var zoneTicking = false;
  var syncSnapZone = function () {
    zoneTicking = false;
    if (gliding) return;                                       // the glide calls this again when it arrives
    var all = stops();
    document.documentElement.classList.toggle('pf-snap-zone', !!(phoneMq && phoneMq.matches && window.scrollY < all[all.length - 1] - 3));
  };
  var queueSnapZone = function () { if (!zoneTicking) { zoneTicking = true; requestAnimationFrame(syncSnapZone); } };
  window.addEventListener('scroll', queueSnapZone, { passive: true });
  window.addEventListener('resize', queueSnapZone);
  window.addEventListener('load', queueSnapZone);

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
    var lastStop = all[all.length - 1];
    if (y > lastStop + 4) {
      // Below the last place. With the pin on, the last screen can be a little TALLER than a short window (owner, 2026-12-06,
      // Windows laptop: the first scrolls up from the very bottom only crept through it, nothing moved: dead scrolls). A scroll up
      // from there glides: straight to the place above when the extra bit is small, or to the top of the last screen when it is
      // big (more than 40% of the window), so nothing is skipped unseen. Without the pin (phones) scrolling stays normal.
      if (!endStop().length) return null;
      return y - lastStop <= window.innerHeight * 0.4 ? all[all.length - 2] : lastStop;
    }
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
  var PHONE_GLIDE_BASE_MS = 700, PHONE_GLIDE_MS_PER_PX = 0.35;   // phones only: 364px = 827 ms, 730px = 955 ms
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
    // Phones (owner, 2026-12-07): the logo now follows the scroll exactly (shared.js), so the glide itself sets how long the flight
    // is seen: slower and longer than on desktop. Desktop and tablet: unchanged.
    var phone = window.matchMedia && window.matchMedia('(max-width: 720px)').matches;
    var duration = Math.min(MAX_GLIDE_MS, phone ? PHONE_GLIDE_BASE_MS + PHONE_GLIDE_MS_PER_PX * Math.abs(target - from) : GLIDE_BASE_MS + GLIDE_MS_PER_PX * Math.abs(target - from));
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
        arrivedAt = now;
        calmUntil = Math.max(calmUntil, now + COOLDOWN_MS);
        queueSnapZone();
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

  // Is this wheel event the start of a new swipe (see NEW_SWIPE_* above)? Called for EVERY wheel event so the history is complete.
  var startsNewSwipe = function (e) {
    var now = performance.now();
    var d = Math.abs(e.deltaY) * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1);
    var sign = e.deltaY > 0 ? 1 : -1;
    var turned = lastSign !== 0 && sign !== lastSign;
    if (now - lastWheelAt > SWIPE_GAP_MS) peakPx = 0;
    peakPx = Math.max(peakPx, d); lastPx = d; lastWheelAt = now;
    recentWheel = recentWheel.filter(function (r) { return now - r.t <= RECENT_MS; });
    recentWheel.push({ t: now, d: d });
    lastSign = sign;
    if (gliding || now < arrivedAt + SETTLE_MS || d < NEW_SWIPE_MIN_PX) return false;
    if (turned) return true;
    var newest = [], before = [];
    recentWheel.forEach(function (r) { (now - r.t <= NEWEST_MS ? newest : before).push(r.d); });
    if (newest.length < MIN_EVENTS || before.length < MIN_EVENTS) return false;
    var mean = function (a) { return a.reduce(function (sum, x) { return sum + x; }, 0) / a.length; };
    return mean(newest) > mean(before) * NEW_SWIPE_RATIO && mean(newest) >= NEW_SWIPE_MIN_PX;
  };

  var typing = function () {
    var el = document.activeElement;
    if (!el) return false;
    var tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
  };

  var isTail = function () {
    return !gliding && performance.now() < arrivedAt + TAIL_GUARD_MS && lastPx < peakPx * TAIL_WEAK_RATIO;
  };

  window.addEventListener('wheel', function (e) {
    if (e.ctrlKey || e.deltaY === 0) return;                  // pinch zoom / sideways
    var fresh = startsNewSwipe(e);
    if (fresh && locked()) { calmUntil = 0; hardUntil = 0; }  // the old swipe's tail must not swallow a new one
    if (!fresh && !locked() && isTail()) {                    // a quiet gap let the lock go, but this is still the old tail
      e.preventDefault();
      calmUntil = performance.now() + QUIET_MS;
      hardUntil = Math.max(hardUntil, calmUntil);
      return;
    }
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

  queueSnapZone();

  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || typing()) return;
    var direction = 0;
    if (e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) direction = 1;
    if (e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) direction = -1;
    if (direction) handle(e, direction);
  });
})();
