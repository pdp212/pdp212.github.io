/**
 * src/utils/cms-sync.js — Optional Live Content Sync from Cloudflare KV (/api/cms/content)
 * Skips network calls on local static preview servers (127.0.0.1 / localhost) unless ?cms=1
 * so local tests remain deterministic with zero 404 console errors.
 */
(function () {
  'use strict';

  function isPlainObject(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }

  function mergeDeep(target, source) {
    if (!isPlainObject(target) || !isPlainObject(source)) return target;
    Object.keys(source).forEach(function (key) {
      var srcVal = source[key];
      if (srcVal === undefined) return;
      if (Array.isArray(srcVal)) {
        target[key] = srcVal.slice();
      } else if (isPlainObject(srcVal)) {
        if (!isPlainObject(target[key])) target[key] = {};
        mergeDeep(target[key], srcVal);
      } else {
        target[key] = srcVal;
      }
    });
    return target;
  }

  function applyContent(content) {
    if (!isPlainObject(content)) return false;

    if (isPlainObject(content.profile) && window.PORTFOLIO_DATA && window.PORTFOLIO_DATA.profile) {
      mergeDeep(window.PORTFOLIO_DATA.profile, content.profile);
    }
    if (isPlainObject(content.about) && window.PORTFOLIO_DATA && window.PORTFOLIO_DATA.about) {
      mergeDeep(window.PORTFOLIO_DATA.about, content.about);
    }
    if (isPlainObject(content.contact) && window.PORTFOLIO_DATA && window.PORTFOLIO_DATA.contact) {
      mergeDeep(window.PORTFOLIO_DATA.contact, content.contact);
    }
    if (isPlainObject(content.projects) && window.WorkData && typeof window.WorkData.applyCmsOverrides === 'function') {
      window.WorkData.applyCmsOverrides(content.projects);
    }

    if (window.I18n && typeof window.I18n.rerenderViews === 'function') {
      window.I18n.rerenderViews();
    }
    return true;
  }

  function shouldSync() {
    var host = (window.location && window.location.hostname) || '';
    var search = (window.location && window.location.search) || '';
    if (search.indexOf('cms=1') !== -1) return true;
    if (search.indexOf('cms=0') !== -1) return false;
    return host !== '127.0.0.1' && host !== 'localhost' && host !== '';
  }

  function syncFromServer() {
    if (!shouldSync() || typeof fetch !== 'function') {
      return Promise.resolve(false);
    }
    return fetch('/api/cms/content', { cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) return null;
        return res.json();
      })
      .then(function (payload) {
        if (payload && payload.ok && payload.content) {
          return applyContent(payload.content);
        }
        return false;
      })
      .catch(function () {
        return false;
      });
  }

  window.CmsSync = {
    applyContent: applyContent,
    syncFromServer: syncFromServer,
  };
})();
