/* EventX board animation (home page, product 2).
   Loop: empty gradient -> every card builds in -> the camera zooms straight to Recent expenses (no waiting)
         -> three new receipts are added there (scanned, pending, approved) -> the camera slides to Spend by category, which
         changes because of that receipt -> slides to Budget vs actual, which changes the same way -> zoom out
         -> one shine across the finished board -> hold -> fade -> repeat.
   The whole board is drawn from the data below, so changing a number or a category is a one-line edit.
   With reduced motion the finished board is shown, static. */
(() => {
  const STAGE_W = 768, STAGE_H = 781;      // the board is drawn at this size, then scaled to its frame
  const CUR = '₹';                         // currency symbol
  const GRADIENT_MS = 150;                 // empty gradient on its own, before anything appears
  const START_DELAY_MS = 300;              // after picking the product (the slide-in takes .8s; the cards start as it lands)
  const ALL_IN_MS = 2700;                  // every card has appeared -> the camera starts at once
  const LOOP_GAP_MS = 1500;                // camera back home -> fade starts
  const FADE_MS = 400;
  const ZOOM = 1.6;                        // camera zoom for the tour
  const ZOOM_MS = 900;                     // zoom in / out
  const PAN_MS = 800;                      // slide from one card to the next at the same zoom
  const HOLD_MS = 1300;                    // time spent on the donut and on the bars (the change starts after SETTLE_MS, then the numbers need ~.9s)
  const SETTLE_MS = 150;                   // camera has landed -> things start to happen
  const STAGGER_MS = 500;                  // gap between one new receipt arriving and the next
  const SCAN_MS = 600, PENDING_MS = 650, APPROVED_MS = 400;   // how long the new receipts show each status

  /* ---------- Data ---------- */
  const CATS = [                           // budget and spent per category (they add up to 120,000 / 84,320)
    { id: 'venue',     name: 'Venue',     color: '#b57bff', budget: 36000, spent: 32000 },
    { id: 'catering',  name: 'Catering',  color: '#fdb713', budget: 24000, spent: 21500 },
    { id: 'travel',    name: 'Travel',    color: '#4fd1c5', budget: 20000, spent: 14820 },
    { id: 'marketing', name: 'Marketing', color: '#ff7aa8', budget: 24000, spent: 9000 },
    { id: 'swag',      name: 'Swag',      color: '#7aa8ff', budget: 16000, spent: 7000 },
  ];
  const EXPENSES = [
    { name: 'Grand Hotel Lisbon',   cat: 'venue',     amt: 12400, status: 'ok' },
    { name: 'SkyJet Airlines',      cat: 'travel',    amt: 4860,  status: 'ok' },
    { name: 'Gourmet Catering Co.', cat: 'catering',  amt: 6200,  status: 'pending' },
    { name: 'BrightAds Campaign',   cat: 'marketing', amt: 3150,  status: 'ok' },
    { name: 'Swag & Co.',           cat: 'swag',      amt: 1980,  status: 'pending' },
  ];
  const NEW_EXPENSES = [                   // the receipts that arrive live; every loop plays the same ones, and they are big enough to move the charts a lot
    { name: 'Social Media Ads',    cat: 'marketing', amt: 9600 },
    { name: 'Branded Merchandise', cat: 'swag',      amt: 8000 },
    { name: 'Speaker Flights',     cat: 'travel',    amt: 4800 },
  ];
  const TREND = [4, 9, 15, 22, 31, 38, 47, 55, 63, 71, 78, 84];                // cumulative spend per day, in thousands
  const BAR_MAX = 40000;                   // top of the bar chart's scale

  const fresh = () => ({ budget: 120000, approved: 38, pending: 7, rejected: 2,
    cats: CATS.map(c => ({ ...c })), spentOf() { return this.cats.reduce((s, c) => s + c.spent, 0); } });
  let S = fresh();

  /* ---------- Build-in delays (ms after the board starts building) ---------- */
  const D = { head: 0, kpi: 175, kpiStep: 85, donut: 630, arc: 770, arcStep: 110, legend: 840, legendStep: 70,
    bars: 1050, bar: 1190, barStep: 85, list: 1470, row: 1610, rowStep: 100, trend: 1750, line: 1890, appr: 2030, apprBar: 2170, apprStep: 85 };

  const frame = document.getElementById('exFrame');
  const $ = s => frame.querySelector(s);       // scoped to the board, so it can never grab something else on the page
  const $$ = s => [...frame.querySelectorAll(s)];
  const stage = $('#exStage');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Keep the fixed-size board scaled to whatever width the frame has. */
  const fit = () => stage.style.setProperty('--s', frame.clientWidth / STAGE_W);
  new ResizeObserver(fit).observe(frame);
  fit();

  /* ---------- Formatting ---------- */
  const money = n => CUR + Math.round(n).toLocaleString('en-US');
  const kilo = n => CUR + (n / 1000).toFixed(1) + 'k';
  const FMT = { money, kilo, int: n => String(Math.round(n)), receipts: n => Math.round(n) + ' receipts',
                pct: n => Math.round(n) + '%', k: n => (n / 1000).toFixed(1) + 'k' };
  const pct = (n, of) => Math.round((n / of) * 100) + '%';

  /* A number that counts up: data-bind says which value, data-fmt how to print it, data-at when to start. */
  const num = (bind, fmt, at, tag = 'b', cls = 'ex-num') =>
    `<${tag} class="${cls}" data-bind="${bind}" data-fmt="${fmt}" data-at="${at}">${FMT[fmt](0)}</${tag}>`;
  const anim = (d, extra = '') => `ex-anim ${extra}" style="--d:${d}`;

  /* ---------- Markup pieces ---------- */
  const icon = id => `<svg class="ex-i" viewBox="0 0 24 24"><use href="#ex-i-${id}"/></svg>`;
  const catOf = id => S.cats.find(c => c.id === id);
  const CHIP = { scan: 'Scanning', pending: 'Pending', ok: 'Approved' };

  const rowHTML = (e, status) => `
    <span class="ex-ic" style="--c:${catOf(e.cat).color}">${icon(e.cat)}</span>
    <span class="ex-rn"><b>${e.name}</b><span>${catOf(e.cat).name}</span></span>
    <span class="ex-amt">${money(e.amt)}</span>
    <span class="ex-chip ${status}">${CHIP[status]}</span>`;

  /* Trend: 11 fixed days, then "today", which always equals the Spent total. */
  const TW = 240, TH = 84;
  const trendPoints = last => [...TREND.slice(0, -1), last].map((v, i, a) => [(i / (a.length - 1)) * TW, TH - (v / 120) * TH]);
  const trendSVG = () => {
    const pts = trendPoints(S.spentOf() / 1000), [ex, ey] = pts.at(-1);
    return `<svg viewBox="0 0 ${TW} ${TH + 4}" preserveAspectRatio="none">
      <defs><linearGradient id="exArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#aa55ff" stop-opacity=".55"/><stop offset="1" stop-color="#aa55ff" stop-opacity="0"/></linearGradient></defs>
      <line class="ex-budget" x1="0" x2="${TW}" y1="1" y2="1"/>
      <g class="ex-lineclip" style="--d:${D.line}">
        <polygon id="exArea2" fill="url(#exArea)"/>
        <polyline id="exLine" class="ex-line" vector-effect="non-scaling-stroke"/>
        <circle id="exDot" class="ex-dot" cx="${ex}" cy="${ey}" r="3.5"/>
        <circle id="exPing" class="ex-ping" cx="${ex}" cy="${ey}" r="3.5"/>
      </g></svg>`;
  };
  const drawTrend = last => {
    const pts = trendPoints(last), str = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '), [ex, ey] = pts.at(-1);
    $('#exLine').setAttribute('points', str);
    $('#exArea2').setAttribute('points', `0,${TH} ${str} ${TW},${TH}`);
    ['#exDot', '#exPing'].forEach(q => { $(q).setAttribute('cx', ex); $(q).setAttribute('cy', ey); });
  };
  /* The end of the line glides to the new total, and a ring pulses so the change is noticeable. */
  const tweenTrend = (to, ms) => {
    const from = $('#exLine')._v ?? S.spentOf() / 1000, mine = token, t0 = performance.now();
    $('#exLine')._v = to;
    const tick = now => {
      const t = Math.min(1, (now - t0) / ms);
      drawTrend(from + (to - from) * (1 - Math.pow(1 - t, 3)));
      if (t < 1 && mine === token) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    const ping = $('#exPing');
    ping.classList.remove('go');
    void ping.getBoundingClientRect();
    ping.classList.add('go');
  };

  const board = () => `
    <div class="ex-head ${anim(D.head, 'ex-drop')}">
      <img class="ex-logo" src="eventexpense-icon.png?v=20261207a" alt="">
      <div class="ex-ht"><b>Annual Sales Summit 2026</b><span>Lisbon · Mar 12–14 · 420 attendees</span></div>
      <span class="ex-live"><i></i>Live budget</span>
    </div>

    <div class="ex-split">
      <div class="ex-card ex-kpi ${anim(D.kpi)}"><span class="ex-lbl">Total budget</span>${num('budget', 'money', D.kpi + 200)}<em>Approved Jan 5</em></div>
      <div class="ex-card ex-kpi ${anim(D.kpi + D.kpiStep)}"><span class="ex-lbl">Spent</span>${num('spent', 'money', D.kpi + D.kpiStep + 200)}<em data-sub="spent"></em></div>
      <div class="ex-card ex-kpi mint ${anim(D.kpi + 2 * D.kpiStep)}"><span class="ex-lbl">Remaining</span>${num('remaining', 'money', D.kpi + 2 * D.kpiStep + 200)}<em data-sub="remaining"></em></div>
      <div class="ex-card ex-kpi gold ${anim(D.kpi + 3 * D.kpiStep)}"><span class="ex-lbl">Pending approvals</span>${num('pending', 'int', D.kpi + 3 * D.kpiStep + 200)}<em>Awaiting review</em></div>
    </div>

    <div class="ex-split">
      <div class="ex-card ex-donutcard ${anim(D.donut)}">
        <div class="ex-ct">Spend by category</div>
        <div class="ex-donut">
          <svg viewBox="0 0 120 120">
            <circle class="ex-ring" cx="60" cy="60" r="44"/>
            ${S.cats.map((c, i) => `<circle class="ex-arc" data-arc="${c.id}" cx="60" cy="60" r="44" pathLength="100" stroke="${c.color}" style="--d:${D.arc + i * D.arcStep}"/>`).join('')}
            <text class="ex-dtext" x="60" y="62" data-bind="total" data-fmt="kilo" data-at="${D.arc}">${kilo(0)}</text>
            <text class="ex-dsub" x="60" y="76">spent</text>
          </svg>
          <div class="ex-legend">
            ${S.cats.map((c, i) => `<div class="ex-lg ${anim(D.legend + i * D.legendStep)}"><i style="background:${c.color}"></i>${c.name}<b data-pct="${c.id}" data-fmt="pct"></b></div>`).join('')}
          </div>
        </div>
      </div>

      <div class="ex-card ex-barcard ${anim(D.bars)}">
        <div class="ex-ct">Budget vs actual <span class="ex-key"><span><i></i>Budget</span><span><i class="a"></i>Actual</span></span></div>
        <div class="ex-chart">
          ${S.cats.map((c, i) => `<div class="ex-g">
            <div class="ex-bar" style="--h:${(c.budget / BAR_MAX) * 100}%;--d:${D.bar + i * D.barStep}"></div>
            <div class="ex-bar a" data-bar="${c.id}" style="--c:${c.color};--d:${D.bar + i * D.barStep + 80}"><em data-fmt="k"></em></div>
          </div>`).join('')}
        </div>
        <div class="ex-xl">${S.cats.map(c => `<span>${c.name}</span>`).join('')}</div>
      </div>
    </div>

    <div class="ex-split">
      <div class="ex-card ex-listcard ${anim(D.list)}">
        <div class="ex-ct">Recent expenses ${num('receipts', 'receipts', D.list + 200, 'small', '')}</div>
        <div class="ex-rows" id="exRows">
          ${EXPENSES.map((e, i) => `<div class="ex-row ${anim(D.row + i * D.rowStep)}">${rowHTML(e, e.status)}</div>`).join('')}
        </div>
      </div>

      <div class="ex-side">
        <div class="ex-card ex-trend ${anim(D.trend)}">
          <div class="ex-ct">Spend trend <small>12 days · vs ${kilo(S.budget)}</small></div>
          ${trendSVG()}
        </div>
        <div class="ex-card ex-appr ${anim(D.appr)}">
          <div class="ex-ct">Approvals</div>
          ${[['approved', 'Approved', 'var(--mint)'], ['pending', 'Pending', 'var(--gold)'], ['rejected', 'Rejected', 'var(--rose)']].map(([id, label, c], i) =>
            `<div class="ex-ar">${label}<span class="ex-track"><i data-ab="${id}" style="--c:${c};--d:${D.apprBar + i * D.apprStep}"></i></span>${num(id, 'int', D.appr + 200, 'b', '')}</div>`).join('')}
        </div>
      </div>
    </div>`;

  /* ---------- Numbers and charts follow the state ---------- */
  let token = 0;                           // bumping it cancels every pending step and count
  const CANCELLED = Symbol('cancelled');
  const step = ms => {
    const mine = token;
    return new Promise((ok, no) => setTimeout(() => (token === mine ? ok() : no(CANCELLED)), ms));
  };
  const later = (ms, fn) => step(ms).then(fn, () => {});

  const VALUE = {
    budget: () => S.budget, spent: () => S.spentOf(), remaining: () => S.budget - S.spentOf(), total: () => S.spentOf(),
    pending: () => S.pending, approved: () => S.approved, rejected: () => S.rejected,
    receipts: () => S.approved + S.pending + S.rejected,
  };

  const countTo = (el, to, ms) => {
    const fmt = FMT[el.dataset.fmt], from = el._v ?? 0, mine = token, t0 = performance.now();
    el._v = to;
    if (!ms) { el.textContent = fmt(to); return; }
    const tick = now => {
      const t = Math.min(1, (now - t0) / ms);
      el.textContent = fmt(from + (to - from) * (1 - Math.pow(1 - t, 3)));
      if (t < 1 && mine === token) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  const bindAll = (names, ms) => names.forEach(n => $$(`[data-bind="${n}"]`).forEach(el => countTo(el, VALUE[n](), ms)));

  /* Each chart has its own painter, so the camera tour can update them one at a time, each when the camera is on it.
     They set the CSS variables the charts read; the shapes glide to the new values by CSS transitions. */
  const paintDonut = (ms = 0) => {                            // ms: how long the % labels take to count to their new value
    const spent = S.spentOf();
    let start = 0;
    S.cats.forEach(c => {
      const share = (c.spent / spent) * 100;
      const arc = $(`[data-arc="${c.id}"]`);
      arc.style.setProperty('--len', Math.max(0, share - 0.8).toFixed(2));
      arc.style.setProperty('--rot', `${(start * 3.6 - 90).toFixed(2)}deg`);
      start += share;
      countTo($(`[data-pct="${c.id}"]`), share, ms);
    });
  };
  const paintBars = (ms = 0) => S.cats.forEach(c => {
    const bar = $(`[data-bar="${c.id}"]`);
    bar.style.setProperty('--h', `${(c.spent / BAR_MAX) * 100}%`);
    countTo(bar.firstElementChild, c.spent, ms);
  });
  const paintKpi = () => {                                    // approval bars and the small texts under the KPI numbers
    const total = VALUE.receipts(), spent = S.spentOf();
    ['approved', 'pending', 'rejected'].forEach(id => $(`[data-ab="${id}"]`).style.setProperty('--w', pct(S[id], total)));
    $('[data-sub="spent"]').textContent = pct(spent, S.budget) + ' of budget used';
    $('[data-sub="remaining"]').textContent = pct(S.budget - spent, S.budget) + ' left';
  };

  /* ---------- The new receipts: they arrive one by one, then all get scanned, pending, approved. Their money reaches the charts later (see the tour). ---------- */
  const setChip = (row, status) => {
    const chip = row.querySelector('.ex-chip');
    chip.className = `ex-chip ${status}`;
    chip.textContent = CHIP[status];
  };

  const addReceipts = async () => {
    const list = $('#exRows'), rows = [];
    for (const exp of NEW_EXPENSES) {
      const row = document.createElement('div');
      row.className = 'ex-row ex-new';
      row.innerHTML = rowHTML(exp, 'scan');
      list.prepend(row);
      void row.offsetHeight;                                 // commit the collapsed start, so it grows rather than appears
      const last = list.lastElementChild;
      last.style.transition = 'opacity .3s';
      last.style.opacity = 0;                                // the oldest row makes room
      row.classList.add('show', 'flash');
      later(450, () => last.remove());
      rows.push(row);
      await step(STAGGER_MS);
    }
    await step(SCAN_MS);                                     // all three show "Scanning"

    rows.forEach(row => setChip(row, 'pending'));
    S.pending += rows.length;
    bindAll(['pending', 'receipts'], 600);
    paintKpi();
    await step(PENDING_MS);

    rows.forEach(row => setChip(row, 'ok'));                 // approved
    S.pending -= rows.length;
    S.approved += rows.length;
    bindAll(['pending', 'approved'], 600);
    paintKpi();
    await step(APPROVED_MS);
  };

  /* ---------- The camera tour: zoom to a card, slide to the next at the same zoom, zoom out ---------- */
  /* Points the camera at the middle of `el` at zoom `z`. It never leaves the board (the clamp), and it reads
     layout offsets, so a card's own build-in motion can't skew where it aims. CSS animates the move. */
  const camera = (el, z, ms) => {
    const aim = (centre, size, view) => Math.min(0, Math.max(size * (1 - z), view / 2 - centre * z));
    const tx = aim(el.offsetLeft + el.offsetWidth / 2, STAGE_W, STAGE_W);
    const ty = aim(el.offsetTop + el.offsetHeight / 2, STAGE_H, STAGE_H);
    stage.style.setProperty('--cam-ms', ms + 'ms');
    stage.style.setProperty('--cam', `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) scale(${z})`);
    return step(ms);
  };
  /* The tour: each stop is "camera lands, settles, something happens". */
  const visit = async (el, ms, happens) => {
    await camera(el, ZOOM, ms);
    await step(SETTLE_MS);
    await happens();
  };
  const showSpend = async () => {                            // the receipts' money lands in their categories
    NEW_EXPENSES.forEach(e => { catOf(e.cat).spent += e.amt; });
    bindAll(['spent', 'remaining', 'total'], 900);
    paintDonut(700);
    paintKpi();
    await step(HOLD_MS - SETTLE_MS);
  };
  const showBars = async () => {                             // the same change, now on the bars and the trend
    paintBars(700);
    tweenTrend(S.spentOf() / 1000, 900);
    await step(HOLD_MS - SETTLE_MS);
  };
  const tour = async () => {
    await visit($('.ex-listcard'), ZOOM_MS, addReceipts);   // zoom in on Recent expenses; three new items are added
    await visit($('.ex-donutcard'), PAN_MS, showSpend);      // Spend by category changes because of it
    await visit($('.ex-barcard'), PAN_MS, showBars);         // then Budget vs actual
    await camera(stage, 1, ZOOM_MS);                         // home position
  };

  /* ---------- The loop ---------- */
  const render = () => {
    S = fresh();
    stage.classList.remove('ex-in', 'ex-settled', 'ex-out');
    $('.ex-shine').classList.remove('go');
    stage.style.removeProperty('--cam');                     // camera back home, instantly
    stage.style.removeProperty('--cam-ms');
    stage.innerHTML = board();
    paintDonut();
    paintBars();
    paintKpi();
    drawTrend(S.spentOf() / 1000);
  };

  if (reduced) {                                             // finished board, no motion
    render();
    bindAll(Object.keys(VALUE), 0);
    return;
  }
  frame.classList.add('ex-js');

  const play = async () => {
    try {
      render();                                              // fresh board; only the gradient shows
      await step(GRADIENT_MS);
      stage.classList.add('ex-in');
      $$('[data-at]').forEach(el => later(+el.dataset.at, () => countTo(el, VALUE[el.dataset.bind](), 900)));
      await step(ALL_IN_MS);                                 // every card is on screen: go straight to the camera
      stage.classList.add('ex-settled');
      await tour();
      $('.ex-shine').classList.add('go');                    // one shine across the finished board
      await step(LOOP_GAP_MS);
      stage.classList.add('ex-out');
      await step(FADE_MS);
      play();
    } catch (e) {
      if (e !== CANCELLED) throw e;
    }
  };

  /* Runs only while product 2 is the picked one and the board is on screen (shared logic: home-board-runner.js). */
  render();
  pfBoardRunner({
    frame, product: 2, start: play,
    startDelay: START_DELAY_MS,
    halt: () => { token++; },                                // cancels any step still waiting
    reset: render,                                           // back to the empty gradient
  });
})();
