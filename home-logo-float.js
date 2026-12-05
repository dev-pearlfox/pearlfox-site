// Section 2 big logo + wordmark float up and down like the Eagle View panel (owner, 2026-12-05).
//
// The bob itself is CSS (shared.css, .brand-mark-icon/.brand-mark-word, keyframes pfLogoFloat on the separate
// `translate` property, so it never fights the flight's inline `transform` or the hover zoom's `scale`).
// This file only decides HOW MUCH of it shows, through --lf-amp (0 to 1) on the wrapper .brand-mark-logo:
//   - 1 while the logo is at rest in section 2 (shared.js has set its inline transform to exactly 'none'),
//   - eased down to 0 whenever it is flying to the header or to section 3 (a float on top of the flight
//     would put the landing a few px off),
//   - 0 while shared.js measures (it reads the images' boxes on load and on resize; a float then would
//     be baked into its "rest" spot). This script is loaded BEFORE shared.js so these listeners run first.
// shared.js is not touched. Reduced motion: nothing runs (the CSS is also behind the same media query).
(function () {
  'use strict';
  var wrap = document.querySelector('.brand-mark-logo');
  var imgs = Array.prototype.slice.call(document.querySelectorAll('.brand-mark-icon, .brand-mark-word'));
  if (!wrap || !imgs.length) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var amp = 0;       // what is showing now
  var target = 0;    // where it is heading
  var held = false;  // true while shared.js may be measuring
  var raf = 0;

  var paint = function () { wrap.style.setProperty('--lf-amp', String(amp)); };

  var step = function () {
    raf = 0;
    var d = target - amp;
    if (Math.abs(d) < 0.01) { amp = target; paint(); return; }
    amp += d * 0.12; // about 0.4 s to settle
    paint();
    raf = requestAnimationFrame(step);
  };

  var atRest = function () {
    return imgs.every(function (el) { return el.style.transform === 'none'; });
  };

  var gate = function () {
    if (held) return;
    var want = atRest() ? 1 : 0;
    if (want === target && (raf || amp === target)) return;
    target = want;
    if (!raf) raf = requestAnimationFrame(step);
  };

  // Drop to zero right now, let shared.js measure (it runs after this listener), then re-open next frame.
  var hold = function () {
    held = true;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    amp = 0; target = 0; paint();
    requestAnimationFrame(function () { held = false; gate(); });
  };

  var observer = new MutationObserver(gate);
  imgs.forEach(function (el) { observer.observe(el, { attributes: true, attributeFilter: ['style'] }); });
  window.addEventListener('resize', hold);
  window.addEventListener('load', hold);
  gate();
})();
