(function () {
  document.addEventListener('DOMContentLoaded', function () {
    // Nav starts fully transparent (so the hero image shows through on top);
    // gains a solid background once scrolled past the top so it stays readable.
    // Separately (and at a much smaller threshold): nav-scrolled marks the
    // instant scrolling starts at all — kept around for anything that wants
    // "has scrolled at all" state. The header logo's visibility is driven by
    // --landing-logo-opacity (see updateLogoHandoff below), not by a class.
    var nav = document.querySelector('nav');
    if (nav) {
      var updateNav = function () {
        nav.classList.toggle('nav-solid', window.scrollY > 40);
        nav.classList.toggle('nav-scrolled', window.scrollY > 0);
      };
      updateNav();
      window.addEventListener('scroll', updateNav, { passive: true });
    }

    // -------------------------------------------------------------
    // Mobile hamburger — injected rather than duplicated in markup.
    // Every page already has <nav><div class="wrap">...<div class=
    // "navlinks">...</div></div></nav>; we append a button sibling
    // of .navlinks, then toggle an .is-open class on the links row.
    // CSS at <=720px flips .navlinks into a drop-down drawer; above
    // that the button is display:none and the drawer rules don't
    // apply, so desktop layout is untouched. Button is clickable at
    // all widths once injected, but only visible on mobile.
    // -------------------------------------------------------------
    var navWrap = document.querySelector('nav .wrap');
    var navLinks = document.querySelector('nav .navlinks');
    if (navWrap && navLinks) {
      var navToggle = document.createElement('button');
      navToggle.className = 'nav-toggle';
      navToggle.type = 'button';
      navToggle.setAttribute('aria-label', 'Open menu');
      navToggle.setAttribute('aria-expanded', 'false');
      navToggle.setAttribute('aria-controls', 'nav-primary-links');
      navToggle.innerHTML = '<span></span><span></span><span></span>';
      navLinks.id = navLinks.id || 'nav-primary-links';
      navWrap.appendChild(navToggle);

      var closeDrawer = function () {
        navLinks.classList.remove('is-open');
        navToggle.classList.remove('is-active');
        navToggle.setAttribute('aria-expanded', 'false');
        navToggle.setAttribute('aria-label', 'Open menu');
      };
      var openDrawer = function () {
        navLinks.classList.add('is-open');
        navToggle.classList.add('is-active');
        navToggle.setAttribute('aria-expanded', 'true');
        navToggle.setAttribute('aria-label', 'Close menu');
      };
      navToggle.addEventListener('click', function () {
        if (navLinks.classList.contains('is-open')) closeDrawer();
        else openDrawer();
      });
      // Tapping a link should close the drawer so hash navigation feels
      // natural (the page scrolls to section with the drawer out of the way).
      navLinks.addEventListener('click', function (e) {
        if (e.target.tagName === 'A') closeDrawer();
      });
      // If the viewport is resized up past the mobile breakpoint while the
      // drawer is open, make sure we don't leave stray open-state attributes
      // hanging around on desktop.
      window.addEventListener('resize', function () {
        if (window.innerWidth > 720 && navLinks.classList.contains('is-open')) {
          closeDrawer();
        }
      });
      // Escape to dismiss, standard a11y convention.
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && navLinks.classList.contains('is-open')) closeDrawer();
      });
      // Close on scroll — the drawer sits directly below the nav, which
      // is exactly where the flying brand-mark logo passes through on its
      // way to the nav slot. Leaving it open while scrolling would both
      // overlap the flight visually and give the user no way to see what
      // they're scrolling toward. Scroll-triggered close is the standard
      // mobile nav convention anyway.
      window.addEventListener('scroll', function () {
        if (navLinks.classList.contains('is-open')) closeDrawer();
      }, { passive: true });
    }

    // Toggle a body.is-scrolling class while the user is actively scrolling,
    // clearing it 140ms after the last scroll event. shared.css uses this to
    // pause heavy background SVG animations mid-scroll (see .brand-mark-bg
    // rule) so the scroll-driven flying-logo handoff gets full frame budget.
    var scrollIdleTimer = null;
    var body = document.body;
    window.addEventListener('scroll', function () {
      if (!body.classList.contains('is-scrolling')) body.classList.add('is-scrolling');
      clearTimeout(scrollIdleTimer);
      scrollIdleTimer = setTimeout(function () { body.classList.remove('is-scrolling'); }, 140);
    }, { passive: true });

    // Home page only: the section-2 icon and wordmark each fly to the nav
    // independently — same two elements the whole way, not copies that
    // crossfade — which is what lets them morph from stacked (icon above
    // word, in section 2) to inline (icon beside word, in the nav) as they
    // travel, instead of just shrinking in place. Each is its own FLIP:
    // cache its rest position/size and its own nav target's position/size
    // once, then every scroll frame interpolate a transform between them.
    var brandMark = document.querySelector('.brand-mark');
    var navEl = document.querySelector('nav');
    // Measured from the real nav each time (not hardcoded), since the nav
    // wraps to multiple rows and is taller than the desktop 64px on mobile —
    // a hardcoded value here was silently wrong on phones.
    var getNavH = function () { return navEl ? navEl.getBoundingClientRect().height : 64; };
    // Flight-zone height. On iOS Safari, window.innerHeight grows when the
    // address bar collapses mid-scroll, which would make the flight progress
    // visibly lurch forward at the exact moment the bar hides. Cache the
    // viewport height at measure-time instead, and only refresh it on
    // layout-level resize (orientation change, DevTools device switch) —
    // not on the pseudo-resize that the address bar fires.
    //
    // Detection: iOS Safari's address-bar resize changes HEIGHT but keeps
    // WIDTH unchanged. A real orientation change or window resize changes
    // width too. So we track the last-seen width and only refresh height
    // when the width also moved.
    var cachedViewportH = window.innerHeight;
    var cachedViewportW = window.innerWidth;
    var refreshViewportH = function () {
      if (window.innerWidth !== cachedViewportW) {
        cachedViewportW = window.innerWidth;
        cachedViewportH = window.innerHeight;
      }
    };

    // ---- Section 2 -> section 3 MORPH (owner requirement, 2026-12-04) ----
    // The big PearlFox logo no longer docks in the header. Scrolling from
    // section 2 to section 3 it flies to the Eagle View icon in the section 3
    // card, does a coin flip on the way (PearlFox icon -> Eagle View icon), and
    // lands exactly on the card's icon. The "PearlFox" wordmark flies to the
    // "Eagle View" name and cross-fades into it. Scrolling back up reverses it.
    //   - The icon flyer swaps its picture while the coin is EDGE-ON (90
    //     degrees, zero width, so the swap is invisible): no third image.
    //   - The landing target is the REAL card element, read live every frame,
    //     so the path ends exactly on it. At progress 1 the flyer is hidden and
    //     the real element (kept invisible until then via --ev-icon/--ev-text,
    //     see shared.css) takes over with no jump.
    // Reduced motion: no turn, the logo fades through the swap instead.
    var FLIP_START = 0.12, FLIP_END = 0.82; // share of the flight the coin flip spans
    var FLIP_PERSPECTIVE = 900;             // px, depth of the coin flip
    var WORD_FADE_START = 0.30, WORD_FADE_END = 0.70; // wordmark fades out here
    var TEXT_FADE_START = 0.45, TEXT_FADE_END = 0.95; // Eagle View name, tagline, button fade in here
    var HEADER_FADE_START = 0.88;                      // header PearlFox logo fades back in from here to 1
    var reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    // 0..1 smoothstep of p between a and b.
    var ramp = function (p, a, b) {
      var t = Math.max(0, Math.min(1, (p - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };

    // el = the flying image, navSlotEl = the header slot it starts from on the
    // arrival, landEl = the real section 3 element it lands on, role = 'icon'
    // (does the coin flip) or 'word' (fades into the name).
    var makeFlyer = function (el, navSlotEl, landEl, role) {
      if (!el || !navSlotEl || !landEl) return null;
      var rest = null; // { docTop, docLeft, width, height }
      var target = null; // { top, left, width, height } header slot, used by the ARRIVAL phase only
      var restSrc = el.getAttribute('src');
      var landSrc = landEl.getAttribute('src'); // only the icon landing target is an <img>
      var landFilter = ''; // the landing element's own drop-shadow, copied so the hand-over has no pop
      var showingLand = false; // icon flyer: which face is showing

      var measure = function () {
        // Fully reset to natural in-flow state before measuring — otherwise
        // a stale transform from a previous flight leaks into the fresh
        // measurement.
        el.style.transform = 'none';
        var r = el.getBoundingClientRect();
        rest = {
          docTop: r.top + window.scrollY,
          docLeft: r.left + window.scrollX,
          width: r.width,
          height: r.height
        };
        var t = navSlotEl.getBoundingClientRect();
        target = { top: t.top, left: t.left, width: t.width, height: t.height };
        var f = window.getComputedStyle(landEl).filter;
        landFilter = f && f !== 'none' ? f : '';
      };

      var setFace = function (land) {
        if (role !== 'icon' || !landSrc || land === showingLand) return;
        showingLand = land;
        el.setAttribute('src', land ? landSrc : restSrc);
      };

      // The landing element's drop-shadow, every length divided by the current
      // scale: the flyer is scaled, so its shadow would otherwise shrink with it
      // and the real element would then appear with a bigger one.
      var landShadow = function (scale) {
        if (!landFilter) return '';
        var k = 1 / Math.max(scale, 0.05);
        return landFilter.replace(/(-?[\d.]+)px/g, function (m, n) { return (parseFloat(n) * k) + 'px'; });
      };

      var update = function (progress, arrive, fade) {
        // Landed: the real section 3 element takes over exactly where the
        // flyer ended, so hide the flyer. (Reverse trip: it reappears as soon
        // as progress drops below 1, at the same spot.)
        if (progress >= 1) {
          el.style.opacity = '0';
          return;
        }
        // Arrival fade (owner, 2026-12-04): while the logo is still in the
        // nav slot at the top of the page it is invisible (the static landing
        // logo shows there); it fades in over the first part of the trip down.
        var opacity = fade >= 1 ? 1 : fade;
        if (role === 'word') opacity *= 1 - ramp(progress, WORD_FADE_START, WORD_FADE_END);

        // Current natural position the element would sit at right now if it
        // weren't flying at all (it's a normal in-flow element, so this keeps
        // moving with scroll on its own — that's what the transform below
        // has to counteract).
        var liveTop = rest.docTop - window.scrollY;
        var liveLeft = rest.docLeft - window.scrollX;
        var liveCenterX = liveLeft + rest.width / 2;
        var liveCenterY = liveTop + rest.height / 2;

        if (progress <= 0) {
          setFace(false);
          el.style.filter = '';
          el.style.opacity = opacity >= 1 ? '' : String(opacity);
          if (arrive.a >= 1) {
            el.style.transform = 'none';
            return;
          }
          // ARRIVAL (owner, 2026-12-04): from the top of the page to the
          // top of section 2 the logo travels from the nav slot DOWN to its
          // resting place in section 2. Same FLIP idea as the flight below,
          // reversed: a straight line in screen space from the nav slot to
          // where the logo sits when section 2 is parked just under the nav
          // (the end point is frozen, so scroll speed cannot bend the path).
          // (+ the early px: the page really parks that much further down,
          // and the logo must end exactly where it then naturally sits.)
          var restCenterY = (rest.docTop - (arrive.stop + ARRIVE_EARLY_PX)) + rest.height / 2;
          var navX = target.left + target.width / 2;
          var navY = target.top + target.height / 2;
          var navScale = target.height / rest.height;
          var wantX = navX + (liveCenterX - navX) * arrive.a;
          var wantY = navY + (restCenterY - navY) * arrive.a;
          var arriveScale = navScale + (1 - navScale) * arrive.a;
          el.style.transform = 'translate(' + (wantX - liveCenterX) + 'px,' + (wantY - liveCenterY) + 'px) scale(' + arriveScale + ')';
          return;
        }
        // Where the flight starts, as a fixed screen point: the logo's natural
        // spot at the scroll position where the flight begins (arrive.flightY0).
        // It does not depend on scroll speed or on how late the first frame
        // came, so the path is a clean line from that point to the target (the
        // old "capture it on the first frame" trick let it swing off-screen when
        // section 2 was taller than the flight's scroll zone). Above that scroll
        // position the start is the live spot, so the logo chasing back to
        // rest (the flight is smoothed, see LOGO_LAG_MS) arrives with no jump.
        var flightStart = { x: liveCenterX, y: rest.docTop + rest.height / 2 - Math.min(window.scrollY, arrive.flightY0) };

        // The landing element's live screen box (it scrolls with the page, so
        // the path bends gently toward it and ends exactly on it).
        var land = landEl.getBoundingClientRect();
        var targetCenterX = land.left + land.width / 2;
        var targetCenterY = land.top + land.height / 2;
        var targetScale = land.height / rest.height;

        var desiredX = flightStart.x + (targetCenterX - flightStart.x) * progress;
        var desiredY = flightStart.y + (targetCenterY - flightStart.y) * progress;
        var scale = 1 + (targetScale - 1) * progress;

        var dx = desiredX - liveCenterX;
        var dy = desiredY - liveCenterY;

        var transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + scale + ')';
        if (role === 'icon') {
          if (reducedMotion) {
            // No turn: swap faces at the half-way point, fading through it.
            setFace(progress >= 0.5);
            opacity *= Math.min(1, Math.abs(progress - 0.5) * 8);
          } else {
            // Coin flip: 0 -> 180 degrees. Up to 90 the PearlFox face turns away
            // edge-on; past 90 the Eagle View face turns in from -90 to 0, so
            // neither face is ever mirrored.
            var deg = 180 * ramp(progress, FLIP_START, FLIP_END);
            var landFace = deg >= 90;
            setFace(landFace);
            var turn = landFace ? deg - 180 : deg;
            if (turn !== 0) transform += ' perspective(' + FLIP_PERSPECTIVE + 'px) rotateY(' + turn + 'deg)';
          }
          el.style.filter = showingLand ? landShadow(scale) : '';
        }
        el.style.opacity = opacity >= 1 ? '' : String(opacity);
        el.style.transform = transform;
      };

      return { measure: measure, update: update };
    };

    var iconFlyer = makeFlyer(document.querySelector('.brand-mark-icon'), document.querySelector('.nav-logo-target-icon'), document.querySelector('.ap-app-icon'), 'icon');
    var wordFlyer = makeFlyer(document.querySelector('.brand-mark-word'), document.querySelector('.nav-logo-target-word'), document.querySelector('.ap-text h3'), 'word');

    if (brandMark && (iconFlyer || wordFlyer)) {
      var ticking = false;
      // Flight runs on mobile too — the CSS gives .brand-mark a full
      // viewport min-height on <=720px so its bottom edge is below the fold
      // at scroll=0, keeping flight progress at 0 until the user actually
      // scrolls into Section 2. Desktop vs mobile uses the same code path.

      // Fraction of the flight zone after which the logo has fully landed.
      // 1 = lands exactly when section 2's bottom edge reaches the nav (the
      // original timing); lower = same start point, same destination, but it
      // arrives sooner. Only the speed changes — never the endpoints.
      // Owner, 2026-12-04: slower flight, 0.8 -> 0.92 -> 0.96, plus LOGO_LAG_MS below.
      var FLIGHT_END = 0.96;
      // Share of the hero-to-section-2 scroll over which the static landing
      // logo and the flying logo cross-fade at the nav slot (arrival phase).
      var ARRIVE_FADE = 0.12;
      var ARRIVE_EARLY_PX = 2; // arrival counts as complete this many px before the glide's exact stop
      // Owner, 2026-12-04: "land the logo on section 2 a little slow and
      // smooth". The arrival does not stick to the scroll position; it CHASES
      // it with a soft lag (exponential smoothing, time based so it feels the
      // same on 60Hz and 120Hz), so the logo eases into its spot and settles a
      // moment after the page stops. Bigger = slower and softer.
      // Owner, 2026-12-04: "super slow", and the SAME speed for both trips
      // (section 1 -> 2 arrival and section 2 -> 3 flight), so one setting.
      var LOGO_LAG_MS = 450;
      // PHONES (720px and below; owner, 2026-12-07: "the flying logo is not landed consistent"). The soft lag above makes the logo's
      // path depend on TIMING: it trails the page by a moment, so a second swipe before it had settled made it jump ~90px in one
      // frame, and a fling left it landing late. On a phone the logo is tied straight to the scroll position instead (1 ms lag =
      // no lag), so it is always exactly where the scroll says and lands the very frame the page does; home-glide.js gives
      // phones a longer glide so the flight is still seen. Desktop and tablet keep 450.
      var phoneMq = window.matchMedia ? window.matchMedia('(max-width: 720px)') : null;
      var logoLag = function () { return phoneMq && phoneMq.matches ? 1 : LOGO_LAG_MS; };
      var flyShown = null; // the flight value actually drawn (chases the scroll-driven one)
      var flyT = 0;
      var arriveShown = null; // the arrival value actually drawn (chases arrive.a)
      var arriveT = 0;

      var updateLogoHandoff = function () {
        ticking = false;
        // The section 2 / section 3 boundary — the "section three starting
        // line". 0 = that line has just appeared at the bottom of the
        // viewport (it starts to scroll into view), 1 = it has reached the
        // nav (section 2 fully crossed) — both should have arrived by then.
        var bmRect = brandMark.getBoundingClientRect();
        var lineY = bmRect.bottom;
        var vh = cachedViewportH;
        var zone = vh - getNavH();
        var progress = (vh - lineY) / zone / FLIGHT_END;
        progress = Math.max(0, Math.min(1, progress));
        var nowT = performance.now();

        // Arrival: 0 = top of the page (logo in the nav slot), 1 = section 2
        // parked just under the nav (logo at rest in section 2).
        // 2px early: the glide rounds its stop to a whole pixel, so the
        // arrival must count as complete a hair before the exact stop,
        // otherwise a leftover sub-pixel translate would block the hover zoom.
        var stop = Math.max(1, bmRect.top + window.scrollY - getNavH() - ARRIVE_EARLY_PX);
        var arrive = {
          stop: stop,
          flightY0: bmRect.bottom + window.scrollY - vh, // scroll position where the flight begins (progress 0)
          a: stop > 0 ? Math.max(0, Math.min(1, window.scrollY / stop)) : 1
        };
        // Owner, 2026-12-04: \"super slow\" flight from section 2 to 3. Same soft
        // chase as the arrival: the flight value DRAWN trails the scroll and
        // glides on after the page stops. Above the section 2 stop the arrival
        // owns the logo, so snap there (a jump back to the top must not leave
        // the flight half-way).
        var flyGoal = progress;
        if (flyShown === null || arrive.a < 1) {
          flyShown = flyGoal;
        } else {
          var flyDt = Math.min(64, nowT - flyT);
          flyShown += (flyGoal - flyShown) * (1 - Math.exp(-flyDt / logoLag()));
          // Close enough: land exactly (0.002 of a ~300px trip is under a pixel).
          if (Math.abs(flyGoal - flyShown) < 0.002) flyShown = flyGoal;
        }
        flyT = nowT;
        progress = flyShown;

        // Soft chase. First run, and whenever the section 2 -> 3 flight owns
        // the logo (progress > 0), there is nothing to chase: snap.
        var arriveGoal = arrive.a;
        if (arriveShown === null || progress > 0) {
          arriveShown = arriveGoal;
        } else {
          var dtMs = Math.min(64, nowT - arriveT);
          arriveShown += (arriveGoal - arriveShown) * (1 - Math.exp(-dtMs / logoLag()));
          // Close enough: land exactly, so a settled logo has NO leftover
          // transform (the hover zoom needs that).
          if (Math.abs(arriveGoal - arriveShown) < 0.001) arriveShown = arriveGoal;
        }
        arriveT = nowT;
        arrive.a = arriveShown;
        var fade = progress > 0 ? 1 : Math.min(1, arrive.a / ARRIVE_FADE);

        if (iconFlyer) iconFlyer.update(progress, arrive, fade);
        if (wordFlyer) wordFlyer.update(progress, arrive, fade);

        // The real section 3 card elements stay invisible until the flyers
        // land on them (see .ap-app-icon / .ap-text in shared.css): the icon
        // appears the instant the flyer hands over, the name, tagline and
        // button fade in while the wordmark fades out.
        var rootStyle = document.documentElement.style;
        rootStyle.setProperty('--ev-icon', progress >= 1 ? 1 : 0);
        rootStyle.setProperty('--ev-text', ramp(progress, TEXT_FADE_START, TEXT_FADE_END));

        if (navEl) {
          // Owner, 2026-12-04: the header slot is EMPTY while the logo is down
          // in section 2 (arrival and the first part of the flight), so the
          // header logo shows only at the top of the page (fading out as the
          // flying one fades in over the first part of the arrival) and fades
          // BACK IN as the logo lands as the Eagle View icon in section 3.
          var landingOpacity = progress > 0 ? ramp(progress, HEADER_FADE_START, 1) : 1 - fade;
          navEl.style.setProperty('--landing-logo-opacity', landingOpacity);
        }
        // Still chasing? Keep drawing frames until it has landed.
        if (arriveShown !== arriveGoal || flyShown !== flyGoal) onScroll();
      };

      var onScroll = function () {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(updateLogoHandoff);
        }
      };
      var onResize = function () {
        // Refresh the cached flight-zone height on real layout changes
        // (orientation, device size switch) — but NOT on the pseudo-resize
        // iOS Safari fires when the address bar hides, since that was
        // exactly the lurch we were trying to avoid caching for.
        refreshViewportH();
        if (iconFlyer) iconFlyer.measure();
        if (wordFlyer) wordFlyer.measure();
        updateLogoHandoff();
      };
      onResize();
      // Safety net: re-measure once every resource (images included) has
      // definitely finished loading. The width/height attributes on the
      // <img> tags already fix the root cause (a real-network image load
      // being slower than the initial measure() call, which only showed up
      // live, not locally where the image was instant/cached) — this catches
      // any other later-loading cause of the same class of bug (e.g. a web
      // font swap shifting layout) without needing to diagnose it by name.
      window.addEventListener('load', onResize);
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onResize);
    }
  });
})();
