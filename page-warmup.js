// Page warm-up (owner, 2026-12-06: "first click on Team from Home gets stuck, second time it is fine").
//
// Why it stuck: the page transition (shared.css, @view-transition) keeps the OLD page frozen on screen
// until the NEW page can be painted, and the first time the new page's HTML still has to cross the
// network. Second time it was already in the browser cache, so it looked smooth.
//
// Fix: once the page is idle, quietly download the other pages named in the top menu, so by the time
// the visitor clicks, the page is already here. Download only: nothing from those pages is run, so no
// animation starts early and the visitor counter (pf-counter.js) does not count a page nobody opened.
//
// The list comes from the menu itself (nav a), so adding a page to the menu warms it with no edit here.
// Chrome/Edge: speculation rules (prefetch). Others: <link rel="prefetch">. Skipped on Data Saver / 2G
// and when the site is opened from disk.
(function () {
  'use strict';
  if (location.protocol !== 'https:' && location.protocol !== 'http:') return;
  var conn = navigator.connection;
  if (conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ''))) return;

  function normal(path) { return path === '/' ? '/index.html' : path; }

  function menuPages() {
    var here = normal(location.pathname), seen = {}, list = [];
    Array.prototype.forEach.call(document.querySelectorAll('nav a[href]'), function (a) {
      var url = new URL(a.getAttribute('href'), location.href);
      var path = normal(url.pathname);
      if (url.origin !== location.origin || !/\.html$/.test(path)) return;   // other sites, #anchors-only, files
      if (path === here || seen[path]) return;
      seen[path] = true;
      list.push(path);
    });
    return list;
  }

  function warm() {
    var pages = menuPages();
    if (!pages.length) return;
    if (window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')) {
      var rules = document.createElement('script');
      rules.type = 'speculationrules';
      rules.textContent = JSON.stringify({ prefetch: [{ urls: pages, eagerness: 'immediate' }] });
      document.head.appendChild(rules);
      return;
    }
    pages.forEach(function (path) {
      var link = document.createElement('link');
      link.rel = 'prefetch';
      link.href = path;
      document.head.appendChild(link);
    });
  }

  // After everything the visitor is waiting for has loaded; never compete with the hero or the logo flight.
  function whenIdle() {
    if (window.requestIdleCallback) requestIdleCallback(warm, { timeout: 3000 });
    else setTimeout(warm, 1500);
  }
  if (document.readyState === 'complete') whenIdle();
  else window.addEventListener('load', whenIdle);
})();
