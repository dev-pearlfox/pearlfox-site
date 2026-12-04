// Home page only: hover zoom on the flying PearlFox logo (icon + wordmark),
// both in section 2 and once docked in the nav (owner request, 2026-12-04).
//
// Heart-safe ON PURPOSE (see CLAUDE.md "The Heart"):
//   - shared.js is NOT edited, and .brand-mark-icon / .brand-mark-word keep
//     pointer-events:none, so clicks still pass through to .nav-logo-target.
//     That is why this file does its own hit test (pointer vs the logo's
//     on-screen box) instead of using :hover.
//   - The zoom is the separate CSS `scale` property, never `transform`
//     (shared.js owns `transform`). The `scale` property is applied BEFORE
//     `transform`, so it is only clean while that transform has no
//     translation: at rest (`none`) and docked (a pure scale(...)). Mid-flight
//     the transform carries translate(dx,dy) and a zoom would drag the logo
//     sideways by 10% of that distance, so the zoom is switched off, with no
//     transition, the instant the flight starts.
// Only a data attribute is written to the two flying elements. Mouse devices
// only; reduced motion = no zoom.
(function () {
  'use strict';
  var icon = document.querySelector('.brand-mark-icon');
  var word = document.querySelector('.brand-mark-word');
  if (!icon || !word) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var logo = [icon, word];
  var px = 0, py = 0, hasPointer = false, state = '', frame = 0;

  // true when the element's transform has no translation (none, or a pure scale)
  function zoomIsSafe(el) {
    var t = window.getComputedStyle(el).transform;
    if (t === 'none') return true;
    var m = /^matrix\(([^)]+)\)$/.exec(t);
    if (!m) return false;
    var v = m[1].split(',');
    return Math.abs(parseFloat(v[4])) < 0.5 && Math.abs(parseFloat(v[5])) < 0.5;
  }

  function isOver(el) {
    var r = el.getBoundingClientRect();
    return px >= r.left && px <= r.right && py >= r.top && py <= r.bottom;
  }

  function setState(next) {
    if (next === state) return;
    state = next;
    logo.forEach(function (el) { el.setAttribute('data-pf-zoom', next); });
  }

  function evaluate() {
    frame = 0;
    if (!zoomIsSafe(icon) || !zoomIsSafe(word)) { setState('snap'); return; }
    if (hasPointer && (isOver(icon) || isOver(word))) setState('on');
    else if (state !== '') setState('off');
  }

  function schedule() {
    if (!frame) frame = window.requestAnimationFrame(evaluate);
  }

  document.addEventListener('mousemove', function (e) {
    px = e.clientX; py = e.clientY; hasPointer = true;
    schedule();
  }, { passive: true });
  document.documentElement.addEventListener('mouseleave', function () {
    hasPointer = false;
    schedule();
  });
  window.addEventListener('blur', function () { hasPointer = false; schedule(); });
  window.addEventListener('resize', schedule);
  // Scroll: check right away (not next frame) so a flight that is starting
  // under a stationary pointer never shows a zoomed, translated logo.
  window.addEventListener('scroll', evaluate, { passive: true });
})();
