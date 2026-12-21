/**
 * src/pages/contact.js — CONTACT Page View
 * Dedicated contact page with communication channels, social platforms, direct CTA, and footer
 */

function socialIconSvg(key) {
  var paths = {
    linkedin: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z',
    behance: 'M22 7h-7V5h7v2zm1.726 10c-.442 1.297-2.029 3-5.101 3-3.074 0-5.564-1.729-5.564-5.675 0-3.91 2.325-5.92 5.466-5.92 3.082 0 4.964 1.782 5.375 4.426.078.506.109 1.188.095 2.14H15.97c.13 3.211 3.483 3.312 4.588 2.029h3.168zm-7.686-4h4.965c-.105-1.547-1.136-2.219-2.477-2.219-1.466 0-2.277.768-2.488 2.219zm-9.574 6.988H0V5.021h6.953c5.476.081 5.58 5.444 2.72 6.906 3.461 1.26 3.577 8.061-3.207 8.061zM3 11h3.584c2.508 0 2.906-3-.312-3H3v3zm3.391 3H3v3.016h3.341c3.055 0 2.868-3.016.05-3.016z',
    youtube: 'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z',
    instagram: 'M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z',
    github: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12'
  };
  var d = paths[key];
  if (!d) return '';
  return '<svg class="social-icon-svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" focusable="false"><path d="' + d + '"/></svg>';
}

function renderContactPage() {
  var c = PORTFOLIO_DATA.contact;
  var p = PORTFOLIO_DATA.profile;
  var container = el('page-contact');
  if (!container) return;

  var esc = typeof escapeHtml === 'function' ? escapeHtml : function (v) { return v; };
  var urlSafe = typeof safeUrl === 'function' ? safeUrl : function (v) { return v; };
  var isVi = window.I18n && window.I18n.getLang() === 'vi';
  var tr = (window.I18n && window.I18n.t) ? window.I18n.t : function (_, fb) { return fb; };
  var viC = (isVi && c.vi) ? c.vi : null;
  var sloganText = (window.I18n && window.I18n.pick) ? window.I18n.pick(p, 'slogan') : p.slogan;

  var phoneDisplay = c.phone.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3');
  var icons = c.icons || {};
  var safeEmail = esc(c.email);
  var safeEmailHref = urlSafe('mailto:' + c.email);
  var safeInquiryHref = urlSafe('mailto:' + c.email + '?subject=Project%20Inquiry%20%E2%80%94%20PDP%20Portfolio');
  var safePhoneHref = urlSafe('tel:+84' + c.phone.replace(/^0/, ''));
  var safePhoneDisplay = esc(phoneDisplay);
  var safeContactLocation = esc(c.location);
  var safeLinkedinUrl = c.socials.linkedin ? urlSafe(c.socials.linkedin) : '';
  var safeBehanceUrl = c.socials.behance ? urlSafe(c.socials.behance) : '';
  var safeYoutubeUrl = c.socials.youtube ? urlSafe(c.socials.youtube) : '';
  var safeInstagramUrl = c.socials.instagram ? urlSafe(c.socials.instagram) : '';
  var safeGithubUrl = c.socials.github ? urlSafe(c.socials.github) : '';

  container.innerHTML = ''
    + '<section class="section contact-section" aria-label="Contact Information">'
    +   '<div class="section-header fade-in">'
    +     '<div class="section-header-line-left" aria-hidden="true"></div>'
    +     '<h2 class="section-title">' + esc(tr('contact.title', 'Contact')) + '</h2>'
    +     '<div class="section-header-line" aria-hidden="true"></div>'
    +   '</div>'
    +   '<div class="contact-layout">'
    +     '<div class="contact-headline fade-in" data-delay="0">'
    +       '<h3 class="contact-big">' + esc((viC && viC.headlineLine1) || tr('contact.headline1', "Let's create")) + '<br/><em>' + esc((viC && viC.headlineEm) || tr('contact.headlineEm', 'something')) + '</em><br/>' + esc((viC && viC.headlineLine3) || tr('contact.headline3', 'extraordinary.')) + '</h3>'
    +       '<div class="contact-availability-badge">' + esc((viC && viC.availability) || tr('contact.availability', '● CURRENTLY OPEN FOR PRODUCTION & FREELANCE')) + '</div>'
    +       '<p class="contact-subtext">' + esc((viC && viC.subtext) || tr('contact.subtext', 'Available for event videography, commercial video editing, color grading, and motion design projects.')) + '</p>'
    +       '<div class="contact-action-box">'
    +         '<a href="' + safeInquiryHref + '" class="btn-accent contact-cta-btn">' + esc((viC && viC.ctaLabel) || tr('contact.cta', 'Send Project Inquiry ↗')) + '</a>'
    +         '<button type="button" class="btn-outline contact-copy-btn" id="copyEmailBtn">' + esc((viC && viC.copyLabel) || tr('contact.copyEmail', 'Copy Email')) + '</button>'
    +         '<span class="contact-copy-status" id="copyEmailStatus" role="status" aria-live="polite"></span>'
    +       '</div>'
    +     '</div>'
    +     '<div class="contact-info fade-in" data-delay="200" id="contactInfo">'
    +       '<div class="contact-row">'
    +         '<span class="contact-label">'
    +           (icons.email ? '<img src="' + urlSafe(icons.email) + '" class="contact-icon" alt="" style="width:22px;height:22px;vertical-align:middle;margin-right:12px;opacity:0.85;">' : '')
    +           esc(tr('contact.labelEmail', 'Email')) + '</span>'
    +         '<a href="' + safeEmailHref + '" class="contact-value" id="contactEmail">' + safeEmail + '</a>'
    +       '</div>'
    +       '<div class="contact-divider" aria-hidden="true"></div>'
    +       '<div class="contact-row">'
    +         '<span class="contact-label">'
    +           '<svg class="contact-icon contact-icon-svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true" focusable="false" style="vertical-align:middle;margin-right:12px;opacity:0.85;"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>'
    +           esc(tr('contact.labelHotline', 'Hotline')) + '</span>'
    +         '<a href="' + safePhoneHref + '" class="contact-value" id="contactPhone">' + safePhoneDisplay + '</a>'
    +       '</div>'
    +       '<div class="contact-divider" aria-hidden="true"></div>'
    +       '<div class="contact-row">'
    +         '<span class="contact-label">'
    +           (icons.location ? '<img src="' + urlSafe(icons.location) + '" class="contact-icon" alt="" style="width:22px;height:22px;vertical-align:middle;margin-right:12px;opacity:0.85;">' : '')
    +           esc(tr('contact.labelLocation', 'Location')) + '</span>'
    +         '<span class="contact-value">' + safeContactLocation + '</span>'
    +       '</div>'
    +       '<div class="contact-divider" aria-hidden="true"></div>'
    +       '<div class="contact-links">'
    +         (safeLinkedinUrl  ? '<a href="' + safeLinkedinUrl  + '" target="_blank" rel="noopener noreferrer" class="contact-platform-link" id="linkedinLink">'  + socialIconSvg('linkedin')  + '<span>LinkedIn ↗</span></a>'  : '')
    +         (safeBehanceUrl   ? '<a href="' + safeBehanceUrl   + '" target="_blank" rel="noopener noreferrer" class="contact-platform-link" id="behanceLink">'   + socialIconSvg('behance')   + '<span>Behance ↗</span></a>'   : '')
    +         (safeYoutubeUrl   ? '<a href="' + safeYoutubeUrl   + '" target="_blank" rel="noopener noreferrer" class="contact-platform-link" id="youtubeLink">'   + socialIconSvg('youtube')   + '<span>YouTube ↗</span></a>'   : '')
    +         (safeInstagramUrl ? '<a href="' + safeInstagramUrl + '" target="_blank" rel="noopener noreferrer" class="contact-platform-link" id="instagramLink">' + socialIconSvg('instagram') + '<span>Instagram ↗</span></a>' : '')
    +         (safeGithubUrl    ? '<a href="' + safeGithubUrl    + '" target="_blank" rel="noopener noreferrer" class="contact-platform-link" id="githubLink">'    + socialIconSvg('github')    + '<span>GitHub ↗</span></a>'    : '')
    +       '</div>'
    +     '</div>'
    +   '</div>'
    +   '<footer class="site-footer" role="contentinfo">'
    +     '<div class="footer-inner">'
    +       '<p class="footer-name">' + esc(p.fullName) + '</p>'
    +       '<p class="footer-copy">© ' + esc(c.copyrightYear || 2026) + ' · ' + esc((viC && viC.footerCopy) || tr('contact.footerRights', 'All rights reserved')) + ' · ' + esc(p.location) + '</p>'
    +       '<p class="footer-slogan">' + esc(sloganText) + '</p>'
    +     '</div>'
    +   '</footer>'
    + '</section>';

  var copyBtn = el('copyEmailBtn');
  var copyStatus = el('copyEmailStatus');
  if (copyBtn && copyStatus) {
    var statusTimer = null;
    var btnResetTimer = null;
    var origLabel = copyBtn.textContent;
    copyBtn.addEventListener('click', function () {
      var emailStr = c.email || '';
      function showStatus(ok) {
        copyStatus.textContent = ok
          ? ((viC && viC.copiedPrefix) || tr('contact.copied', 'Copied')) + ' ' + emailStr + (isVi ? '' : ' ' + tr('contact.toClipboard', 'to clipboard.'))
          : 'Email: ' + emailStr;
        if (ok) {
          copyBtn.classList.add('is-copied');
          copyBtn.textContent = isVi ? 'Đã sao chép ✓' : 'Copied ✓';
          clearTimeout(btnResetTimer);
          btnResetTimer = setTimeout(function () {
            copyBtn.classList.remove('is-copied');
            copyBtn.textContent = origLabel;
          }, 2500);
        }
        clearTimeout(statusTimer);
        statusTimer = setTimeout(function () {
          copyStatus.textContent = '';
        }, 4000);
      }

      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(emailStr).then(
          function () { showStatus(true); },
          function () { fallbackCopy(emailStr, showStatus); }
        );
      } else {
        fallbackCopy(emailStr, showStatus);
      }
    });
  }
}

function fallbackCopy(text, done) {
  var ok = false;
  var ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    ok = document.execCommand('copy');
  } catch (e) {}
  document.body.removeChild(ta);
  done(ok);
}
