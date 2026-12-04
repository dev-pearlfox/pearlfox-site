// Home page only: the six "what PearlFox builds" hexagon tiles in section 2 fade
// in (a chain: Desktop Apps first, then each tile comes out of the one before it) when section 2 is reached, and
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
  new IntersectionObserver(function (entries) {
    section.classList.toggle('bm-in', entries[0].isIntersecting);
  }, { rootMargin: '-8% 0px -80% 0px', threshold: 0 }).observe(section);
})();
