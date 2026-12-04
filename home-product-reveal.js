// Home page only: the Eagle View panel and its three floating chips in section 3
// arrive like the hero words "Work. Focus. Relax." do: they rise in one after
// another, un-blurring as they go (see the "Eagle View arrival" block in
// shared.css). It plays when section 3 is reached and replays every time the
// visitor comes back to it.
// This file only flips the ap-in class. Own file ON PURPOSE: shared.js holds the
// logo flight (the Heart) and is not touched. Without JS (or without
// IntersectionObserver) the panel and chips are simply visible.
(function () {
  'use strict';
  var section = document.getElementById('products');
  if (!section || !section.querySelector('.ap-panel')) return;
  if (!('IntersectionObserver' in window)) return;

  section.classList.add('ap-reveal-ready');
  // Same "reached" band as the honeycomb (home-capsules.js): the top of the
  // section has come up into the top fifth of the screen.
  new IntersectionObserver(function (entries) {
    section.classList.toggle('ap-in', entries[0].isIntersecting);
  }, { rootMargin: '-8% 0px -80% 0px', threshold: 0 }).observe(section);
})();
