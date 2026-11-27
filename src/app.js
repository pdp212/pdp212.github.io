/**
 * src/app.js — Core Entry Point
 * Renders all 4 page views (Home, Work, Profile, Contact) and initializes Page Reveal
 */
(function () {
  'use strict';

  // ── Render Global SEO & Meta ──
  if (typeof renderMeta === 'function') {
    renderMeta();
  }

  // ── Render Initial Static SPA Page Views (Work renders lazily on #work entry) ──
  if (typeof renderHomePage === 'function') {
    renderHomePage();
  }
  if (typeof renderProfilePage === 'function') {
    renderProfilePage();
  }
  if (typeof renderContactPage === 'function') {
    renderContactPage();
  }

  // ── Page Reveal Animation ──
  var revealEl = el('pageReveal');
  if (revealEl) {
    setTimeout(function () {
      revealEl.classList.add('done');
      document.body.classList.remove('loading');
    }, 1200);
  } else {
    document.body.classList.remove('loading');
  }

})();
