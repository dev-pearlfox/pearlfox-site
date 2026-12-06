// Home page only: the Eagle View panel and its three floating chips in section 3.
//
// 1. Arrival: when section 3 is reached the panel rises in like the hero words
//    "Focus. Work. Relax." (see the "Eagle View arrival" block in shared.css).
//    It replays every time the visitor comes back to the section.
// 2. Click to open (owner, 2026-12-05): the panel arrives tucked behind its right
//    edge, only the toggle shows (pulsing, with a "Click to open" hint). A click
//    slides the panel out and, at the same moment, one light sweep plays across it
//    (it rides on the panel); when the sweep ends the three chips arrive. Click
//    again to slide it back in. Leaving the section resets it.
//
// This file only flips classes on the section; every look and timing is CSS.
// Own file ON PURPOSE: shared.js holds the logo flight (the Heart) and is not
// touched. Without JS or IntersectionObserver the panel is simply visible, open.
// With "reduce motion" on, the click step is skipped: panel and chips just show.
(function () {
  'use strict';
  var section = document.getElementById('products');
  if (!section || !section.querySelector('.ap-panel')) return;
  if (!('IntersectionObserver' in window)) return;

  section.classList.add('ap-reveal-ready');

  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var button = section.querySelector('.ap-toggle');
  var image = section.querySelector('.ap-panel-shot');
  var shine = section.querySelector('.ap-shine');
  var canClick = !reduced && button && image && shine;
  if (canClick) section.classList.add('ap-click-ready');
  // Warm-up (owner, 2026-12-06: "first click stucks, second is smooth"): decode the panel picture now,
  // while the visitor is still reading above, not at the first click (see "Warm layers" in shared.css).
  if (canClick && image.decode) image.decode().catch(function () {});

  var isOpen = false;

  function setOpen(open) {
    isOpen = open;
    section.classList.toggle('ap-open', open);
    button.setAttribute('aria-expanded', open ? 'true' : 'false');
    button.setAttribute('aria-label', (open ? 'Close' : 'Open') + ' the Eagle View panel');
    if (open) {
      // The sweep starts with the slide (owner, 2026-12-05).
      shine.classList.add('ap-shining');
    } else {
      // Back in: drop everything that was waiting for the slide or the sweep.
      section.classList.remove('ap-settled', 'ap-chips-on');
      shine.classList.remove('ap-shining');
    }
  }

  // The slide-out has finished (CSS transition on the image's translate): the clip can go, so the shadow is not cut.
  image.addEventListener('transitionend', function (e) {
    if (e.propertyName !== 'translate' || !isOpen) return;
    section.classList.add('ap-settled');
  });
  // The sweep has finished, now the chips may arrive.
  shine.addEventListener('animationend', function () {
    shine.classList.remove('ap-shining');
    if (isOpen) section.classList.add('ap-chips-on');
  });

  if (canClick) {
    button.addEventListener('click', function () { setOpen(!isOpen); });
  }

  // Same "reached" band as the honeycomb (home-capsules.js): the top of the
  // section has come up into the top fifth of the screen.
  new IntersectionObserver(function (entries) {
    var reached = entries[0].isIntersecting;
    section.classList.toggle('ap-in', reached);
    if (!reached && canClick && isOpen) setOpen(false);   // replay on the next visit
  }, { rootMargin: '-8% 0px -80% 0px', threshold: 0 }).observe(section);
})();
