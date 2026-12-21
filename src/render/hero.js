/**
 * src/render/hero.js — Global Metadata Renderer
 */
function renderMeta() {
  var p = PORTFOLIO_DATA.profile;
  var role = (window.I18n && window.I18n.pick) ? window.I18n.pick(p, 'role') : p.role;
  var title = p.fullName + ' — ' + role;
  document.title = title;
  var prefix = (window.I18n && window.I18n.t) ? window.I18n.t('meta.descPrefix', 'Portfolio of ') : 'Portfolio của ';
  var inWord = (window.I18n && window.I18n.t) ? window.I18n.t('meta.descIn', ' in ') : ' tại ';
  var metaDesc = prefix + p.fullName + ' — ' + role + inWord + p.location + '.';
  var descEl = el('pageDesc');
  if (descEl) descEl.setAttribute('content', metaDesc);
  var ogTitleEl = el('ogTitle');
  if (ogTitleEl) ogTitleEl.setAttribute('content', title);
}
