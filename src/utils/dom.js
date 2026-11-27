/**
 * src/utils/dom.js — DOM Utilities
 */
function el(id) {
  return document.getElementById(id);
}

function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(url) {
  if (url === null || url === undefined) return '';
  var str = String(url).trim();
  if (!str) return '';
  if (/^(https?:|mailto:|tel:)/i.test(str)) {
    return escapeHtml(str);
  }
  if (/^[a-zA-Z0-9_./-]+(\?[a-zA-Z0-9_=&%.-]+)?(#[a-zA-Z0-9_.-]+)?$/.test(str) && !/^\/\//.test(str)) {
    return escapeHtml(str);
  }
  return '#';
}

function parseMarkdown(text) {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
}

function splitTextToSpans(text) {
  if (!text) return '';
  var words = String(text).split(' ');
  return words.map(function (word) {
    var chars = word.split('').map(function (char) {
      return '<span class="hero-char">' + escapeHtml(char) + '</span>';
    }).join('');
    return '<span class="hero-word">' + chars + '</span>';
  }).join(' ');
}
