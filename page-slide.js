// Page slide (owner, 2026-12-06: "Home and Products are on the home page but the other tabs are individual pages; those should open
// with the slide transition like the Team page, and vice versa").
//
// shared.css opts every page into cross-document view transitions. The browser takes a picture of the page you leave and of the page
// you arrive on; this file only says WHICH WAY they slide, by the order of the menu (Home, Products, Services, Company, Team,
// Security, FAQ, Contact): going to a tab on the right slides the old page out to the left and the new one in from the right; going to a
// tab on the left does the opposite. Back / forward in the browser works the same way, because the direction comes from the two
// addresses, not from the click. The CSS that does the sliding is in shared.css (html[data-pf-slide]).
//
// Loaded as a plain script in <head> (not deferred): the pagereveal event fires before the first paint, and the answer has to be
// on <html> by then. It is tiny, and cached after the first visit. A page that is not in the menu (or an unknown previous page) gets
// no slide: the swap stays instant, as before. Browsers without page transitions never fire pagereveal with a transition: nothing
// happens (Team keeps its own old slide-in fallback, see team.html).
(function () {
  'use strict';

  // Left to right, as in the menu. Products is a section of the Home page, so it is placed by its #hash, just right of Home.
  // (Contact used to be a Home section too; since 2026-12-07 it is its own page, contact.html, the last tab.)
  var ORDER = ['index.html', 'services.html', 'company.html', 'team.html', 'security.html', 'faq.html', 'contact.html'];
  var PRODUCTS = 0.5;

  // Where an address sits in the menu, or null when it is not a menu page.
  var place = function (href) {
    var url;
    try { url = new URL(href, location.href); } catch (e) { return null; }
    if (url.origin !== location.origin) return null;
    var file = url.pathname.split('/').pop() || 'index.html';
    var at = ORDER.indexOf(file);
    if (at === -1) return null;
    if (at === 0) return url.hash === '#products' ? PRODUCTS : 0;
    return at;
  };

  addEventListener('pagereveal', function (e) {
    if (!e.viewTransition) return;
    var root = document.documentElement;
    root.classList.add('pf-vt');   // a page transition is running: team.html switches its own fallback slide-in off
    var from = window.navigation && navigation.activation && navigation.activation.from;
    var before = place(from ? from.url : document.referrer);
    var now = place(location.href);
    if (before === null || now === null || before === now) return;
    root.setAttribute('data-pf-slide', now > before ? 'fwd' : 'back');
  });
})();
