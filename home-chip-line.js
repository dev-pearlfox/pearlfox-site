/* Lines from the three floating boxes to the rows on the panel (owner, 2026-12-05).
   The boxes float up and down and so does the panel, so a line cannot be a fixed drawing: every frame it is a smooth
   curve from the box's inner edge to the panel's edge at the height of the row it is talking about, ending in a dot.
   Where a row is comes from the panel picture (app-screenshot.webp, 444 x 1117): row heights below are in that picture's
   own pixels (the same numbers as the badges' --y), and the panel body starts 28px from its left (the toggle strip).
   Change the picture, change the rows / EDGE below.
   Each box has its own line and its own list of rows to visit one after another (STOPS), telling the story of each row:
     box 1 (left)   Mails, Meetings, To Do        box 2 (right)  ServiceNow, Jira, Azure Boards        box 3 (left)  Teams, Slack
   The loop only runs while the section is on screen, and a line is only shown while product 1 is picked, the panel is
   open, its box has appeared and there are 24px of room between the box and the panel. The look is in shared.css (.ap-link). */
(function () {
  var section = document.getElementById('products');
  var visual = section && section.querySelector('.ap-visual');
  if (!visual) return;
  var firstSvg = visual.querySelector('.ap-link');
  var shot = visual.querySelector('.ap-panel-shot');
  if (!firstSvg || !shot) return;

  var lastSvg = firstSvg;
  var PIC_H = 1117;         // picture height
  var EDGE = 28 / 444;      // where the panel body starts on its left, as a share of the picture's width (its right edge is the picture's right edge)
  var DWELL = 2500;         // ms a line rests on a row
  var TRAVEL = 900;         // ms a line takes to glide to the next row
  var FADE = 260;           // ms the text takes to fade out (and again to fade in)
  var STAGGER = 0.35;       // box 2 and 3 wait this share of DWELL longer than the one before, so the three do not all switch at the same moment
  var MIN_ROOM = 24;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');

  /* The numbers match the badges on the picture. Each first stop is also the text that index.html holds. */
  var BOXES = [
    { chip: '.ap-chip1', side: 'left', stops: [
      { row: 110, label: 'Unread mails', value: '8 new today', sub: '\u2191 Just synced' },
      { row: 192, label: 'Meetings',     value: '3 today',     sub: 'Next in 12 min' },
      { row: 273, label: 'To Do',        value: '5 open',      sub: '1 due today' } ] },
    { chip: '.ap-chip2', side: 'right', stops: [
      { row: 354, label: 'ServiceNow',   value: '2 incidents', sub: '1 high priority' },
      { row: 438, label: 'Jira',         value: '7 issues',    sub: '3 in review' },
      { row: 520, label: 'Azure Boards', value: '4 work items', sub: '2 in progress' } ] },
    { chip: '.ap-chip3', side: 'left', stops: [
      { row: 600, label: 'Teams',        value: '9 unread',    sub: '2 mentions' },
      { row: 680, label: 'Slack',        value: '6 unread',    sub: '1 direct message' } ] }
  ];

  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }   // slow, fast, slow

  function shown(chip) {
    if (document.hidden) return false;
    var picked = section.getAttribute('data-product');
    if (picked && picked !== '1') return false;
    if (section.classList.contains('ap-click-ready') && !section.classList.contains('ap-open')) return false;
    return parseFloat(getComputedStyle(chip).opacity) > 0.05;
  }

  /* One box + one line. The first line is the one in index.html; the others are copies of it. */
  function makeLink(cfg, index) {
    var chip = visual.querySelector(cfg.chip);
    if (!chip) return null;
    var svg = index === 0 ? firstSvg : firstSvg.cloneNode(true);
    if (index > 0) { lastSvg.parentNode.insertBefore(svg, lastSvg.nextSibling); }
    lastSvg = svg;   // so the lines sit in the page in box order
    var line = svg.querySelector('.ap-link-line'), dot = svg.querySelector('.ap-link-dot'), ring = svg.querySelector('.ap-link-ring');
    var labelEl = chip.querySelector('.ap-chip-l'), valueEl = chip.querySelector('.ap-chip-v'), subEl = chip.querySelector('.ap-chip-s');
    var stops = cfg.stops, right = cfg.side === 'right';
    var stop = 0, rowNow = stops[0].row, rowFrom = rowNow, rowTo = rowNow, travelStart = 0, nextAt = 0;
    var wait = DWELL * (1 + STAGGER * index);   // the first rest (the later boxes rest longer once, so they start out of step)

    function showText(st) { labelEl.textContent = st.label; valueEl.textContent = st.value; subEl.textContent = st.sub; }

    /* Glide to the next row: the end point tweens (see tick), the text fades out, changes while invisible, fades back in. */
    function advance(now) {
      stop = (stop + 1) % stops.length;
      rowFrom = rowNow; rowTo = stops[stop].row; travelStart = now;
      chip.classList.add('ap-swap');
      setTimeout(function () { showText(stops[stop]); chip.classList.remove('ap-swap'); }, FADE + 40);
    }

    /* Every frame: move the end point along its tween, and start the next glide when the line has rested long enough.
       The rest timer only runs while the line is actually showing, so a hidden tab or a closed panel does not use it up. */
    function tick(now, visible) {
      if (rowNow !== rowTo) {
        var t = Math.min(1, (now - travelStart) / TRAVEL);
        rowNow = rowFrom + (rowTo - rowFrom) * ease(t);
        if (t === 1) { rowNow = rowTo; nextAt = now + DWELL; }
      } else if (!visible || reduce.matches) {
        nextAt = now + wait;
      } else if (now >= nextAt) {
        advance(now);
      }
    }

    return function draw(v, s, z) {
      var c = chip.getBoundingClientRect();
      // From the box's edge that faces the panel to the panel's edge that faces the box, at the row's height.
      // Screen pixels divided by z (the zoom, see loop): the lines are drawn inside the zoomed container, in its own units.
      var x1 = ((right ? c.left : c.right) - v.left) / z, y1 = (c.top + c.height / 2 - v.top) / z;
      var x2 = ((right ? s.right : s.left + s.width * EDGE) - v.left) / z, y2 = (s.top + s.height * (rowNow / PIC_H) - v.top) / z;
      var room = right ? x1 - x2 : x2 - x1;
      var on = c.width > 0 && shown(chip) && room >= MIN_ROOM;   // c.width 0 = the box is not displayed (phones)
      tick(performance.now(), on);
      svg.classList.toggle('ap-link-on', on);
      if (!on) return;
      var mid = x1 + (x2 - x1) / 2;
      line.setAttribute('d', 'M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' C' + mid.toFixed(1) + ' ' + y1.toFixed(1) + ' ' + mid.toFixed(1) + ' ' + y2.toFixed(1) + ' ' + x2.toFixed(1) + ' ' + y2.toFixed(1));
      dot.setAttribute('cx', x2.toFixed(1)); dot.setAttribute('cy', y2.toFixed(1));
      ring.setAttribute('cx', x2.toFixed(1)); ring.setAttribute('cy', y2.toFixed(1));
    };
  }

  var draws = BOXES.map(makeLink).filter(Boolean);
  var onScreen = false, looping = false;

  function loop() {
    if (!onScreen) { looping = false; return; }
    var v = visual.getBoundingClientRect(), s = shot.getBoundingClientRect();
    /* z = the shrink-to-fit zoom of short windows (shared.css, owner 2026-12-06): drawn width over layout width, 1 when there is none.
       Without it the lines were measured on screen but drawn inside the zoomed container, so they missed the panel. */
    var z = visual.offsetWidth ? v.width / visual.offsetWidth : 1;
    if (!(z > 0) || Math.abs(z - 1) < 0.002) z = 1;
    draws.forEach(function (draw) { draw(v, s, z); });
    requestAnimationFrame(loop);
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      onScreen = entries[entries.length - 1].isIntersecting;
      if (onScreen && !looping) { looping = true; requestAnimationFrame(loop); }
    }).observe(visual);
  } else {
    onScreen = true; looping = true; requestAnimationFrame(loop);
  }
})();
