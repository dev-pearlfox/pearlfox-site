/* Row badges shake now and then, like the badges in the real app when a count changes (owner, 2026-12-05).
   One badge at a time, picked at random, never the same one twice running, every 2 to 5 seconds. The shake itself is
   CSS (.ap-badge.ap-shake in shared.css: the app's badgeVibrate, 0.55s, twice).
   It STARTS when the panel opens (owner, 2026-12-05: "the badge shaking should start when the panel is expanded"): a fresh schedule
   begins at each opening, the first shake comes FIRST_SHAKE ms later (just after the slide-out, which takes .8s), and it stops
   when the panel closes or another product is picked. While running, a shake is skipped if the panel is off screen or the tab
   is hidden. Never with reduced motion. */
(function () {
  var section = document.getElementById('products');
  if (!section) return;
  var badges = [].slice.call(section.querySelectorAll('.ap-badge'));
  var panel = section.querySelector('.ap-panel');
  if (!badges.length || !panel) return;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduce && reduce.matches) return;
  var last = -1;

  var FIRST_SHAKE = 1000;   // ms after the panel opens (the slide-out takes .8s)
  var timer = 0, running = false;

  function panelIsOut() {
    var picked = section.getAttribute('data-product');
    if (picked && picked !== '1') return false;
    return !section.classList.contains('ap-click-ready') || section.classList.contains('ap-open');
  }

  function canShake() {
    if (document.hidden) return false;
    var r = panel.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  }

  function shakeOne() {
    var i;
    do { i = Math.floor(Math.random() * badges.length); } while (i === last && badges.length > 1);
    last = i;
    var el = badges[i];
    el.classList.add('ap-shake');
    setTimeout(function () { el.classList.remove('ap-shake'); }, 1500); // same 1.5 s the app uses
  }

  function tick() {
    if (canShake()) shakeOne();
    timer = setTimeout(tick, 2000 + Math.random() * 3000);
  }

  function start() { if (running) return; running = true; timer = setTimeout(tick, FIRST_SHAKE); }
  function stop() {
    if (!running) return;
    running = false; clearTimeout(timer);
    badges.forEach(function (b) { b.classList.remove('ap-shake'); });
  }
  function sync() { if (panelIsOut()) start(); else stop(); }

  new MutationObserver(sync).observe(section, { attributes: true, attributeFilter: ['class', 'data-product'] });
  sync();
})();
