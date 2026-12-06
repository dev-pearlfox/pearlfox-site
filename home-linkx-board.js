/* LinkX board animation (home page, section 3, product 3). Markup: .ap-lx in index.html; styles: home-linkx-board.css.
   Loop: build in -> quick shine -> zoom into PearlFox -> cursor adds two bookmarks -> zoom out -> hold -> fade -> repeat.
   Without this script (or with reduced motion) the finished board just sits there, static. */
(() => {
  const STAGE_W = 768, STAGE_H = 781;      // the board is drawn at this size, then scaled to its frame
  const ZOOM = 2;                          // how close the camera gets to the PearlFox group
  const SHINE_MS = 600;                    // one quick sweep
  const DRAG_MS = 800;                     // how long the Eagle View / EventX swap takes
  const GLIDE = 'cubic-bezier(.45,0,.2,1)'; // same curve as the cursor's CSS glide, so the dragged row and pointer stay glued together
  const ZOOM_MS = 1200;                    // length of the camera glide (matches .cam's CSS transition)
  const MOVE_MS = 900;                     // PearlFox container slides into the first slot
  const SHRINK_MS = 900;                   // ...then trims its empty space
  const LOOP_GAP_MS = 2000;                // last move finished -> next loop starts building (includes the fade-out)
  const FADE_MS = 500;                     // fade-out, the last part of that gap

  /* What the cursor adds, in order. The two new rows are swapped with a drag at the end. */
  const ADDS = [
    { name: 'Gmail',   url: 'gmail.com',   icon: 'lx-gmail.svg' },
    { name: 'YouTube', url: 'youtube.com', icon: 'lx-youtube.svg' },
  ];

  const frame  = document.getElementById('lxFrame');
  const stage  = document.getElementById('lxStage');
  const cam    = document.getElementById('lxCam');
  const cursor = document.getElementById('lxCursor');
  const arrow  = cursor.firstElementChild;                // the part that gets squashed on click
  const pop    = document.getElementById('lxPop');
  const group  = document.getElementById('lxPfGroup');
  const addBtn = () => group.querySelector('.add');

  /* Keep the fixed-size board scaled to whatever width the frame has. */
  const fit = () => stage.style.setProperty('--s', frame.clientWidth / STAGE_W);
  new ResizeObserver(fit).observe(frame);
  fit();

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  /* ---------- 1. Build-in delays ----------
     Every animated piece gets --d (ms): columns left to right, groups top to bottom,
     then a group's rows one by one, then its + button. */
  let buildMs = 0;
  frame.querySelectorAll('.col').forEach((col, c) => {
    [...col.children].forEach((el, k) => {
      const base = c * 120 + k * 260;
      let end = base + 300;
      el.style.setProperty('--d', base);
      el.querySelectorAll('.row').forEach((row, r) => {
        end = base + 300 + r * 110;
        row.style.setProperty('--d', end);
      });
      const add = el.querySelector('.add');
      if (add) { end += 110; add.style.setProperty('--d', end); }
      el.querySelectorAll('[data-count]').forEach(n => (n.dataset.at = base + 300));
      buildMs = Math.max(buildMs, end);
    });
  });
  const lastPopAt = buildMs;                             // when the very last piece starts popping in
  buildMs += 700;                                        // ...and when it has finished
  stage.style.setProperty('--sheen-ms', SHINE_MS + 'ms');
  stage.style.setProperty('--sheen-at', lastPopAt + 'ms');       // shine leaves as the last piece starts landing
  frame.classList.add('lx-js');

  /* ---------- 2. Small helpers ---------- */
  const counters = [...frame.querySelectorAll('[data-count]')];
  const resetCounts = () => counters.forEach(n => (n.textContent = 0));
  const countUp = () => counters.forEach(n => {
    const target = +n.dataset.count;
    const start = performance.now() + +n.dataset.at;
    const tick = now => {
      const t = Math.min(Math.max((now - start) / 600, 0), 1);
      n.textContent = Math.round(target * t);
      if (t < 1 && stage.classList.contains('in')) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  /* Position of an element inside the camera layer. Uses offsets (not bounding boxes)
     so zoom and in-flight pop animations don't skew the answer. */
  const origin = el => {
    let x = 0, y = 0;
    for (let n = el; n && n !== cam; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
    return { x, y };
  };
  const center = el => {
    const o = origin(el);
    return { x: o.x + el.offsetWidth / 2, y: o.y + el.offsetHeight / 2 };
  };
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

  /* A cancellable sleep: if the loop is stopped (scrolled away), every pending step rejects. */
  let token = 0;
  const CANCELLED = Symbol('cancelled');
  const step = ms => {
    const mine = token;
    return new Promise((ok, no) => setTimeout(() => (token === mine ? ok() : no(CANCELLED)), ms));
  };

  /* ---------- 3. Camera and cursor ---------- */
  const zoomIn = () => {
    const g = origin(group);
    const cx = g.x + group.offsetWidth / 2;               // centred on the group sideways...
    const top = g.y - 10;                                 // ...and top-aligned, so its header (icon, title, Open all) is in view
    const tx = clamp(STAGE_W / 2 - ZOOM * cx, STAGE_W * (1 - ZOOM), 0);
    const ty = clamp(-ZOOM * top, STAGE_H * (1 - ZOOM), 0);
    cam.style.transform = `translate(${tx}px,${ty}px) scale(${ZOOM})`;
  };
  const zoomOut = () => (cam.style.transform = '');

  const showCursor = () => {                              // appears at the bottom-right of the group, then glides off to the + button
    const g = origin(group), a = origin(addBtn());
    cursor.style.transition = 'none';
    cursor.style.transform = `translate(${g.x + group.offsetWidth - 24}px,${a.y + 240}px)`;
    void cursor.offsetWidth;                              // flush, so the jump above is not animated
    cursor.style.transition = '';
    cursor.classList.add('on');
  };
  const hideCursor = () => cursor.classList.remove('on');

  const moveTo = async (el, ms = 900) => {
    const c = center(el);
    cursor.style.setProperty('--mv', ms + 'ms');          // glide lasts exactly as long as we wait, so the click starts on a settled pointer
    cursor.style.transform = `translate(${c.x}px,${c.y}px)`;
    await step(ms);
  };
  const click = async el => {
    const face = el.querySelector('b') || el;
    arrow.animate([{ scale: 1 }, { scale: .78 }, { scale: 1 }], { duration: 260 });
    face.animate([{ scale: 1 }, { scale: .86 }, { scale: 1 }], { duration: 260 });
    await step(300);
  };

  /* ---------- 4. The "add bookmark" mini-story ---------- */
  const urlBox = pop.querySelector('.pop-url');
  const type = async text => {
    urlBox.textContent = '';
    for (const ch of text) { urlBox.textContent += ch; await step(32); }
  };
  const openPop = item => {
    const add = addBtn();
    pop.style.top = add.offsetTop + add.offsetHeight + 10 + 'px';
    pop.querySelector('.pop-img').src = item.icon;
    urlBox.textContent = '';
    pop.classList.remove('got');
    pop.classList.add('on');
  };
  const insertRow = item => {
    const row = document.createElement('div');
    row.className = 'row new';
    row.innerHTML = `<img class="ico" src="${item.icon}" alt=""><span>${item.name}</span>`;
    group.querySelector('.rows').append(row);
    void row.offsetHeight;                                // start from height 0, then grow
    row.classList.add('show');
    const count = group.querySelector('.count');
    count.textContent = +count.textContent + 1;
    count.animate([{ scale: 1 }, { scale: 1.5 }, { scale: 1 }], { duration: 350 });
  };

  /* Cursor grabs the first new row (Gmail) and drags it below the second (YouTube); YouTube slides up into its place. */
  const swapRows = async () => {
    const [first, second] = group.querySelectorAll('.row.new');   // Gmail, YouTube
    const pitch = second.offsetTop - first.offsetTop;     // distance between the two row slots
    await moveTo(first, 800);
    arrow.style.scale = '.85';                            // grab
    await step(250);

    const c = center(first);
    cursor.style.setProperty('--mv', DRAG_MS + 'ms');
    cursor.style.transform = `translate(${c.x}px,${c.y + pitch}px)`;
    first.style.zIndex = 2;                               // the dragged row passes over the other one
    const timing = { duration: DRAG_MS, easing: GLIDE, fill: 'forwards' };
    first.animate([
      { transform: 'none', boxShadow: '0 2px 8px rgba(120,90,170,.08)' },
      { transform: `translate(8px,${pitch / 2}px) scale(1.05)`, boxShadow: '0 12px 26px rgba(120,90,170,.3)', offset: .5 },
      { transform: `translateY(${pitch}px)`, boxShadow: '0 2px 8px rgba(120,90,170,.08)' },
    ], timing);
    second.animate([
      { transform: 'none' },
      { transform: `translate(-6px,${-pitch / 2}px) scale(.97)`, offset: .5 },
      { transform: `translateY(${-pitch}px)` },
    ], timing);
    await step(DRAG_MS + 50);

    /* Lock in the new order and drop the temporary animations in the same frame: no flicker. */
    first.parentNode.insertBefore(second, first);
    [first, second].forEach(r => { r.getAnimations().forEach(a => a.cancel()); r.style.zIndex = ''; });
    arrow.style.scale = '';                               // release
    await step(450);
  };

  const addBookmark = async item => {
    await moveTo(addBtn());
    await click(addBtn());
    openPop(item);
    await step(350);
    await type(item.url);
    pop.classList.add('got');                             // globe turns into the site's icon
    await step(450);
    const ok = pop.querySelector('.pop-add');
    await moveTo(ok, 700);
    await click(ok);
    pop.classList.remove('on');
    insertRow(item);
    await step(700);                                      // row grows, + button slides down
  };

  /* ---------- 5. Zoomed out: PearlFox takes the first slot, then trims its height ---------- */
  const wrap = group.closest('.cols');
  const startOrder = [...wrap.children];                  // remembered so reset() can put the columns back
  const startHeight = group.style.getPropertyValue('--h');

  /* Cursor grabs PearlFox's drag handle and pulls its column left; Home slides right into the gap. */
  const moveColumnFirst = async () => {
    const [home, mine] = wrap.children;
    const dx = mine.offsetLeft - home.offsetLeft;          // one column to the left
    const grip = group.querySelector('.grip');

    await moveTo(grip, 600);
    arrow.style.scale = '.85';                            // grab
    await step(250);

    const c = center(grip);
    cursor.style.setProperty('--mv', MOVE_MS + 'ms');
    cursor.style.transform = `translate(${c.x - dx}px,${c.y}px)`;
    const timing = { duration: MOVE_MS, easing: GLIDE, fill: 'forwards' };
    mine.style.zIndex = 2;
    mine.animate([
      { transform: 'none', filter: 'drop-shadow(0 0 0 rgba(80,50,140,0))' },
      { transform: `translate(${-dx / 2}px,-8px) scale(1.03)`, filter: 'drop-shadow(0 18px 22px rgba(80,50,140,.3))', offset: .5 },
      { transform: `translateX(${-dx}px)`, filter: 'drop-shadow(0 0 0 rgba(80,50,140,0))' },
    ], timing);
    home.animate([
      { transform: 'none' },
      { transform: `translate(${dx / 2}px,6px) scale(.98)`, offset: .5 },
      { transform: `translateX(${dx}px)` },
    ], timing);
    await step(MOVE_MS + 50);

    /* Lock in the new order and drop the temporary animations in the same frame: no flicker. */
    wrap.insertBefore(mine, home);
    [home, mine].forEach(col => { col.getAnimations().forEach(a => a.cancel()); col.style.zIndex = ''; });
    arrow.style.scale = '';                               // release
    hideCursor();
    await step(400);
  };

  /* The (now first) PearlFox container shrinks to fit its rows; the card below it follows smoothly. */
  const shrinkGroup = async () => {
    const add = addBtn();
    const to = add.offsetTop + add.offsetHeight + 40;     // + button, then room for the fold chevron
    const from = group.offsetHeight;
    const grow = group.animate({ height: [from + 'px', to + 'px'] },
      { duration: SHRINK_MS, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' });
    await step(SHRINK_MS + 50);
    group.style.setProperty('--h', to + 'px');            // make it permanent, then drop the animation
    grow.cancel();
  };

  /* ---------- 6. The loop ---------- */
  const reset = () => {
    group.querySelectorAll('.row.new').forEach(r => r.remove());
    pop.classList.remove('on', 'got');
    arrow.style.scale = '';
    startOrder.forEach(col => {                           // columns back in their original order and size
      wrap.appendChild(col);
      col.getAnimations().forEach(a => a.cancel());
      col.style.zIndex = '';
    });
    group.getAnimations().forEach(a => a.cancel());
    group.style.setProperty('--h', startHeight);
    hideCursor();
    zoomOut();
    resetCounts();
  };

  const play = async () => {
    try {
      reset();
      stage.classList.add('in');
      countUp();
      await step(lastPopAt + SHINE_MS);                   // shine runs as the last pieces land; zoom starts right as it ends
      zoomIn();
      await step(1300);
      showCursor();
      await step(150);
      for (const item of ADDS) await addBookmark(item);
      await swapRows();                                   // still zoomed in
      zoomOut();
      await step(ZOOM_MS);                                // the cursor stays put while the camera pulls back
      await moveColumnFirst();                            // PearlFox goes to the first slot
      await shrinkGroup();                                // ...and trims its height
      await step(LOOP_GAP_MS - FADE_MS);                  // finished board stays up until the fade starts
      stage.classList.remove('in');
      await step(FADE_MS);
      play();
    } catch (e) {
      if (e !== CANCELLED) throw e;
    }
  };

  /* Runs only while product 3 is the picked one and the board is on screen (shared logic: home-board-runner.js). */
  resetCounts();
  pfBoardRunner({
    frame, product: 3, start: play,
    halt: () => { token++; },              // cancels any step still waiting
    reset: () => { stage.classList.remove('in'); reset(); },   // back to the empty start state
  });
})();
