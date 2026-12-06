/* Home page, section 3: the "Product 1 2 3" capsule (owner, 2026-12-05).
 * - Picking a number sets #products[data-product]; shared.css shows Eagle View for 1 and
 *   two empty boxes for 2 and 3.
 * - Between products the content slides sideways (left when going forward, right when going back; CSS in
 *   shared.css; 2 <-> 3 is slideBox() below).
 * - The glass blob under the numbers moves between them with a stretch (leading edge first,
 *   trailing edge a little later, set in CSS) and a squash (the animate() call below).
 * - Click, tap, ArrowLeft/Right/Up/Down, Home and End all work (tablist pattern).
 * - Scroll pin (owner, 2026-12-05): on a wide, tall-enough screen with motion allowed, the
 *   section sticks at the nav line while the page scrolls through a runway (CSS: .ap-pin-on in
 *   shared.css), and how far you have scrolled picks 1, 2 or 3 (first, second, last third).
 *   Clicking or keying a number scrolls to the middle of that number's third and ignores scroll
 *   changes until it lands, so the glass never flickers through the numbers in between.
 *   Phones / the stacked layout (900px and below), windows under 740px tall and reduced motion
 *   get no pin: there the numbers work by click and tap only.
 * Own file on purpose: shared.js (the Heart) is not touched. The logo flight only reads section
 * 2's edge, and the pin starts exactly where the flight ends (the nav line), so it is not
 * affected; section 3's own height is only read here, never changed. */
(function () {
  var section = document.getElementById('products');
  var picker = section && section.querySelector('.ap-picker');
  if (!picker) return;

  var track = picker.querySelector('.ap-pick-track');
  var panel = section.querySelector('.ap-panel');
  var glass = picker.querySelector('.ap-pick-glass');
  var tabs = [].slice.call(picker.querySelectorAll('[role="tab"]'));
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var wide = window.matchMedia('(min-width: 901px)');
  var wrap = section.parentElement;          // .ap-pin (index.html); without it there is simply no pin
  var nav = document.querySelector('nav');
  var EDGE_GAP = 8;                          // px kept between the capsule and the bottom of the window
  var FLOAT_PX = 10;                         // the panel floats up this far (apFloat3 in shared.css); keep that clear of the nav too
  var RUNWAY_SCREENS = 1.5;                  // extra scrolling while pinned, in window heights
  var current = 0;
  var pinOn = false, runway = 0, pinTop = 0;
  var locked = false, lockTimer = 0, ticking = false;

  /* The glass is placed by its left and right edges, so the two edges can travel on
     different timings in CSS (that difference is the stretch). */
  function place(i) {
    var tab = tabs[i];
    glass.style.setProperty('--gl', tab.offsetLeft + 'px');
    glass.style.setProperty('--gr', (track.clientWidth - tab.offsetLeft - tab.offsetWidth) + 'px');
  }

  function squash() {
    if (reduceMotion.matches || !glass.animate) return;
    glass.animate(
      [
        { transform: 'scale(1, 1)' },
        { transform: 'scale(1.04, 0.78)', offset: 0.3 },
        { transform: 'scale(0.98, 1.1)', offset: 0.68 },
        { transform: 'scale(1, 1)' }
      ],
      { duration: 560, easing: 'ease-in-out' }
    );
  }

  /* The whole capsule flexes too (owner, 2026-12-05: "while switching the whole capsule also stretch a little").
     It stretches wider and a bit flatter toward the side the bubble is going, then springs back, on the same clock as the bubble
     (about 0.6s). Same idea as Apple's glass bar and Material's elastic tab indicator: the thing flexes, it does not just slide.
     Knobs: STRETCH / SQUASH (width and height at the peak: 6% wider, 6% flatter) and PULL_IN (the small overshoot the other way,
     3% narrower, just after). Only transform; the capsule is centred with the separate `translate` property, so the two do not
     fight. Reduced motion: nothing. */
  var STRETCH = 1.06, SQUASH = 0.94, PULL_IN = 0.97;
  function flex(back) {
    if (reduceMotion.matches || !picker.animate) return;
    var origin = back ? '70% 50%' : '30% 50%';   // the edge the bubble moves TOWARD gets the extra stretch
    function frame(x, y, offset) {
      var f = { transform: 'scale(' + x + ', ' + y + ')', transformOrigin: origin };
      if (offset !== undefined) f.offset = offset;
      return f;
    }
    picker.animate(
      [frame(1, 1), frame(STRETCH, SQUASH, 0.28), frame(PULL_IN, 2 - SQUASH, 0.62), frame(1, 1)],
      { duration: 600, easing: 'ease-in-out' }
    );
  }

  /* 2 to 3: product 3 is the empty dark box and product 2 shows a picture, so the box is slid in from the
     right (forward). Everything else, 1 <-> 2/3 and 3 to 2, is done in CSS. */
  function slideBox(back) {
    if (reduceMotion.matches || !panel.animate) return;
    var slide = getComputedStyle(section).getPropertyValue('--ap-slide').trim() || '70px';
    var from = back ? 'calc(' + slide + ' * -1)' : slide;
    var slideT = getComputedStyle(section).getPropertyValue('--ap-slide-t').trim();   // e.g. '.8s cubic-bezier(...)': the same time and easing the CSS uses
    panel.animate(
      [{ translate: from + ' 0', opacity: 0 }, { translate: '0 0', opacity: 1 }],
      { duration: (parseFloat(slideT) || 0.5) * 1000, easing: slideT.slice(slideT.indexOf(' ') + 1) || 'ease', pseudoElement: '::before' }
    );
  }

  /* Coming back to product 1: the boxes and the toggle must slide in with the text and the panel, not after them (see .ap-returning in shared.css). */
  var returningTimer = 0;
  function markReturning(prev, i) {
    window.clearTimeout(returningTimer);
    if (i !== 0 || prev === 0 || reduceMotion.matches) { section.classList.remove('ap-returning'); return; }
    var t = parseFloat(getComputedStyle(section).getPropertyValue('--ap-slide-t')) || 0.5;
    section.classList.add('ap-returning');
    returningTimer = window.setTimeout(function () { section.classList.remove('ap-returning'); }, t * 1000 + 200);
  }

  function select(i) {
    if (i === current) return;
    var prev = current;
    var between = prev > 0 && i > 0;
    track.classList.toggle('to-left', i < current);
    current = i;
    tabs.forEach(function (tab, n) {
      tab.setAttribute('aria-selected', n === i ? 'true' : 'false');
      tab.tabIndex = n === i ? 0 : -1;
    });
    markReturning(prev, i);   // before the switch: transitions take their timing from the styles in force when the switch happens
    section.dataset.product = String(i + 1);
    section.classList.add('ap-swapped'); // from now on the content fades back in (not on first load)
    place(i);
    squash();
    flex(i < prev);
    if (between && i === 2) slideBox(i < prev);   // only when the dark box is arriving (product 3); going 3 to 2 it just fades, so no black panel slides over the EventX picture
  }

  /* ---- scroll pin ---- */
  function canPin() {
    return !!(wrap && wrap.classList.contains('ap-pin') && !reduceMotion.matches && wide.matches &&
      window.CSS && CSS.supports && CSS.supports('position', 'sticky'));
  }

  /* y of an element inside the section, from layout (offsetTop), so floating and reveal animations do not matter */
  function offsetIn(el) {
    var y = 0;
    while (el && el !== section) { y += el.offsetTop; el = el.offsetParent; }
    return el === section ? y : null;
  }

  /* Where to stick the section: the nav line, or higher in a shorter window so the capsule keeps
     EDGE_GAP from the bottom. Returns null when the panel or the card would then slide under the nav,
     even at the top of its float
     (the window is too short to show everything at once, so there is no pin). Measured, not guessed. */
  /* Short windows (owner, 2026-12-06): below 810px tall shared.css shrinks the grid and the capsule with `zoom`, and
     offsetTop / offsetHeight then report the UNZOOMED size (picker bottom 796 when it is drawn at 619), so the pin
     wrongly found "no room" and switched itself off: on a 125% Windows laptop the scroll skipped products 2 and 3.
     The zoom is the ratio of the grid's drawn height to its layout height (1 when there is no zoom, and also 1 in a
     browser that already reports zoomed offsets), and every offset is multiplied by it. */
  function zoomOfGrid() {
    var grid = section.querySelector('.ap-grid');
    var z = grid && grid.offsetHeight ? grid.getBoundingClientRect().height / grid.offsetHeight : 1;
    return z > 0 && Math.abs(z - 1) > 0.002 ? z : 1;
  }

  function fitTop(navH) {
    var cap = offsetIn(picker);
    var tops = [offsetIn(section.querySelector('.ap-panel')), offsetIn(section.querySelector('.ap-text'))];
    if (cap === null || tops[0] === null || tops[1] === null) return null;
    var z = zoomOfGrid();
    var top = Math.min(navH, window.innerHeight - EDGE_GAP - (cap + picker.offsetHeight) * z);
    return top + Math.min(tops[0] * z - FLOAT_PX, tops[1] * z) >= navH ? Math.round(top) : null;
  }

  function layout() {
    var navH = nav ? nav.getBoundingClientRect().height : 64;
    var top = canPin() ? fitTop(navH) : null;
    var on = top !== null;
    if (on) {
      runway = Math.round(window.innerHeight * RUNWAY_SCREENS);
      pinTop = top;
      wrap.style.setProperty('--ap-run', runway + 'px');
      wrap.style.setProperty('--ap-pin-top', pinTop + 'px');
    } else if (wrap) {
      runway = 0;
      wrap.style.removeProperty('--ap-run');
      wrap.style.removeProperty('--ap-pin-top');
    }
    if (wrap) wrap.classList.toggle('ap-pin-on', on);
    pinOn = on;
    if (on) onScroll();
  }

  /* which third of the runway the page is in: 0, 1 or 2 (above the pin = 0, below it = 2) */
  function bandFor() {
    var p = (pinTop - wrap.getBoundingClientRect().top) / runway;   // 0 at the start of the pin, 1 at its end
    return p < 1 / 3 ? 0 : p < 2 / 3 ? 1 : 2;
  }

  function onScroll() {
    ticking = false;
    if (!pinOn || locked) return;
    var i = bandFor();
    if (i !== current) select(i);
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; window.requestAnimationFrame(onScroll); }
  }, { passive: true });

  /* A click or key: select at once, then (when pinned) take the page to the middle of that number's third.
     The last click always wins: a page scroll still on its way to an earlier click is redirected even when the page is
     already inside this number's third (before, that click did nothing, the old scroll carried on, and the page ended on the
     OLD number). The lock that stops the scroll position from picking a product is only let go when the scroll has really
     arrived (an interrupted scroll can fire scrollend too early) or after 1.5 s. */
  var lockTarget = 0;
  function release(force) {
    if (force !== true && Math.abs(window.scrollY - lockTarget) > 3) return;   // not there yet: keep the lock
    window.clearTimeout(lockTimer);
    window.removeEventListener('scrollend', release);
    locked = false;
    onScroll();
  }
  function choose(i) {
    select(i);
    if (!pinOn || (!locked && i === bandFor())) return;
    lockTarget = Math.round(window.scrollY + wrap.getBoundingClientRect().top - pinTop + runway * (i + 0.5) / 3);
    locked = true;
    window.clearTimeout(lockTimer);
    window.removeEventListener('scrollend', release);
    window.addEventListener('scrollend', release);
    lockTimer = window.setTimeout(function () { release(true); }, 1500);   // for browsers without the scrollend event, or a scroll that never arrives
    window.scrollTo({ top: lockTarget, behavior: 'smooth' });
  }

  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { choose(i); });
  });

  picker.addEventListener('keydown', function (e) {
    var to = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to = Math.min(current + 1, tabs.length - 1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to = Math.max(current - 1, 0);
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = tabs.length - 1;
    if (to === null) return;
    e.preventDefault();
    choose(to);
    tabs[to].focus();
  });

  /* Sizes only change with the window or when the font arrives: re-seat the glass without animating. */
  function reseat() { place(current); }
  function refit() { layout(); reseat(); }
  window.addEventListener('resize', refit);
  window.addEventListener('load', refit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refit);
  [wide, reduceMotion].forEach(function (mq) {
    if (mq.addEventListener) mq.addEventListener('change', refit); else if (mq.addListener) mq.addListener(refit);
  });

  section.classList.add('ap-pick-ready'); // shows the capsule (display:none before this)
  refit();
})();
