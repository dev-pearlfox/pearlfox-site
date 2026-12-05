// Refresh rule (owner, 2026-12-05): when a visitor RELOADS the page (F5, Cmd/Ctrl+R,
// browser reload button, pull-to-refresh), they land on the home page hero.
// Only a reload does this. A first visit, a link click, typing a URL and Back/Forward
// are untouched.
//
//   Home page : the browser would normally put the visitor back where they were.
//               Scroll restoration is switched off for this reload and any #anchor
//               is dropped, so the page starts at the hero.
//   Team page : data-home="index.html" on the script tag sends the visitor to the home page.
//
// Loaded as a plain script in <head> (before shared.js) so it runs before the
// browser restores a scroll position. It never touches shared.js (the Heart).
(function () {
  'use strict';
  var nav = window.performance && performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  var isReload = nav ? nav.type === 'reload'
    : !!(window.performance && performance.navigation && performance.navigation.type === 1);
  if (!isReload) return;

  var home = document.currentScript && document.currentScript.getAttribute('data-home');
  if (home) { window.location.replace(home); return; }

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (window.location.hash && history.replaceState) {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }
  window.scrollTo(0, 0);
})();
