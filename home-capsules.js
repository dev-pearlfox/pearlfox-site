// Home page only: the six "what PearlFox builds" hexagon tiles in section 2. The
// "Desktop Apps" tile shows just before the others start (hidden on section 1); the other five fade in (same chain PATH: each tile comes out of the place of the one before it, but all at once, no stagger) once section 2 has landed (scroll still), and
// fade back out when the visitor returns to the hero, so they replay every time.
// Position, size and colour are plain CSS (see the honeycomb block in shared.css);
// this file only flips the bm-in class.
//
// Own file ON PURPOSE: shared.js holds the logo flight (the Heart) and is not
// touched. The tiles are position:absolute inside #company, so they never
// change its height. Without JS they are simply visible (no hidden state).
(function () {
  'use strict';
  var section = document.getElementById('company');
  if (!section || !section.querySelector('.bm-caps')) return;

  if (!('IntersectionObserver' in window)) return;

  section.classList.add('bm-caps-ready');
  // "Reached" = the top of section 2 has come up into the top fifth of the
  // screen (just under the nav), which is exactly where the glide lands. A thin
  // band at the top, so it works the same on short heroes (phones) and tall ones.
  // "Landed" (owner, 2026-12-05): the tiles do NOT start while the page is still
  // gliding in. They start once the scroll has been still for SETTLE_MS while the
  // section is in that band. Leaving the band hides them at once, so they replay.
  var SETTLE_MS = 60, inBand = false, timer = 0;
  function arm() {
    window.clearTimeout(timer);
    timer = window.setTimeout(function () {
      if (inBand) section.classList.add('bm-in');
    }, SETTLE_MS);
  }
  new IntersectionObserver(function (entries) {
    inBand = entries[0].isIntersecting;
    // "Desktop Apps" (tile 2) shows the moment section 2 reaches the band, just
    // BEFORE the other five start (they wait for the scroll to settle).
    // Hidden again with the rest when the visitor leaves (owner, 2026-12-05).
    section.classList.toggle('bm-away', inBand);
    if (inBand) { arm(); return; }
    window.clearTimeout(timer);
    section.classList.remove('bm-in');
  }, { rootMargin: '-8% 0px -80% 0px', threshold: 0 }).observe(section);
  // every scroll event while in the band (and not yet shown) pushes the start back
  window.addEventListener('scroll', function () {
    if (inBand && !section.classList.contains('bm-in')) arm();
  }, { passive: true });
})();
