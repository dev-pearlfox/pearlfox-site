// Refresh rule (owner, 2026-12-05; rewritten 2026-12-07): when a visitor RELOADS any page (F5, Cmd/Ctrl+R, hard refresh,
// the browser reload button, pull-to-refresh), they land on the home page, at the very top (the hero). Only a reload does this:
// a first visit, a link click, typing a URL and Back/Forward are untouched.
//
//   Home page  : no data-home. The page is replaced by a FRESH load of itself (address without any #anchor).
//   Other pages: data-home="index.html" on the script tag. The page is replaced by a fresh load of the home page.
//
// Why a fresh load and not scrollTo(0,0) + history.scrollRestoration='manual' (what this file did before): by the time ANY script in
// the page has run (even an inline one on the first line), Chrome has already started putting the old scroll position back into the
// half-built page, so the visitor saw the Products section for a moment and the page jumped (the "flicker"), and the manual switch
// did not stop it. A fresh navigation never restores a scroll position, so the page simply opens at the top. (Tested 2026-12-07:
// soft and hard reload, from 3 scroll positions and from #products: scrollY was 0 in every frame.)
//
// The page is hidden for the few milliseconds until the new load takes over, so nothing flashes. A replaced load is not a reload,
// so there is no loop. It does not start a page-slide transition either (checked: no viewTransition on that load).
//
// Loaded as a plain script, FIRST in <head> (right after the charset). It never touches shared.js (the Heart).
(function () {
  'use strict';
  var nav = window.performance && performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  var isReload = nav ? nav.type === 'reload'
    : !!(window.performance && performance.navigation && performance.navigation.type === 1);
  if (!isReload) return;

  var script = document.currentScript;
  var target = (script && script.getAttribute('data-home')) || (window.location.pathname + window.location.search);
  var root = document.documentElement;

  root.style.visibility = 'hidden';
  // If the new load never starts (for example the device went offline), do not leave the visitor with a blank page.
  window.setTimeout(function () { root.style.visibility = ''; }, 4000);
  window.location.replace(target);
})();
