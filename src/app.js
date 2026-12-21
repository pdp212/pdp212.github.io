/**
 * src/app.js — Core Entry Point
 * Renders all 4 page views (Home, Work, Profile, Contact) and initializes Page Reveal
 */
(function () {
  'use strict';

  // ── Initialize Language Switcher (Default: EN) ──
  if (window.I18n && typeof window.I18n.init === 'function') {
    window.I18n.init();
  }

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

  // ── Sync live CMS content from Cloudflare KV on production domain ──
  if (window.CmsSync && typeof window.CmsSync.syncFromServer === 'function') {
    window.CmsSync.syncFromServer();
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
