// Home page only: the six "what PearlFox builds" capsules in section 2 slide in
// from the screen edges when section 2 is reached, and slide back out when the
// visitor returns to the hero, so they replay every time.
//
// Own file ON PURPOSE: shared.js holds the logo flight (the Heart) and is not
// touched. The capsules are position:absolute inside #company, so they never
// change its height. Without JS they are simply visible (no hidden state).
(function () {
  'use strict';
  var section = document.getElementById('company');
  if (!section || !section.querySelector('.bm-caps')) return;

  // Side layout only (wider than 900px); on phones the capsules stay compact.
  // CSS cannot compare or average the widths of siblings, and the font changes
  // them, so measure and set min-width (owner's requests, 2026-12-04). The LEFT
  // column is the reference:
  //   1. left 2nd = average of left 1st and left 3rd;
  //   2. each RIGHT capsule is as wide as the left one in the same row (it grows
  //      toward the left, so the right edges stay aligned).
  // min-width can only widen: a right label whose text is longer than the left
  // capsule in its row ("Annual Care & Support" vs "Mobile Apps") keeps its own
  // text width rather than being cut or wrapped.
  function width(el) { return el.getBoundingClientRect().width; }
  function sizeCapsules() {
    var left = section.querySelectorAll('.bm-caps-left .bm-cap');
    var right = section.querySelectorAll('.bm-caps-right .bm-cap');
    if (left.length !== 3 || right.length !== 3) return;
    left[1].style.minWidth = '';
    Array.prototype.forEach.call(right, function (cap) { cap.style.minWidth = ''; });
    if (!window.matchMedia('(min-width: 901px)').matches) return;
    left[1].style.minWidth = (width(left[0]) + width(left[2])) / 2 + 'px';
    Array.prototype.forEach.call(right, function (cap, i) { cap.style.minWidth = width(left[i]) + 'px'; });
  }
  var pending;
  function queueSize() { cancelAnimationFrame(pending); pending = requestAnimationFrame(sizeCapsules); }
  sizeCapsules();
  window.addEventListener('resize', queueSize);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(queueSize);

  if (!('IntersectionObserver' in window)) return;

  section.classList.add('bm-caps-ready');
  // "Reached" = the top of section 2 has come up into the top fifth of the
  // screen (just under the nav), which is exactly where the glide lands. A thin
  // band at the top, so it works the same on short heroes (phones) and tall ones.
  new IntersectionObserver(function (entries) {
    section.classList.toggle('bm-in', entries[0].isIntersecting);
  }, { rootMargin: '-8% 0px -80% 0px', threshold: 0 }).observe(section);
})();
