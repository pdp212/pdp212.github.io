/**
 * src/render/hero.js — Global Metadata Renderer
 */
function renderMeta() {
  var p = PORTFOLIO_DATA.profile;
  var title = p.fullName + ' — ' + p.role;
  document.title = title;
  var metaDesc = 'Portfolio của ' + p.fullName + ' — ' + p.role + ' tại ' + p.location + '.';
  var descEl = el('pageDesc');
  if (descEl) descEl.setAttribute('content', metaDesc);
  var ogTitleEl = el('ogTitle');
  if (ogTitleEl) ogTitleEl.setAttribute('content', title);
}
