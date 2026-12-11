/**
 * src/pages/contact.js — CONTACT Page View
 * Dedicated contact page with communication channels, social platforms, direct CTA, and footer
 */

function renderContactPage() {
  var c = PORTFOLIO_DATA.contact;
  var p = PORTFOLIO_DATA.profile;
  var container = el('page-contact');
  if (!container) return;

  var esc = typeof escapeHtml === 'function' ? escapeHtml : function (v) { return v; };
  var urlSafe = typeof safeUrl === 'function' ? safeUrl : function (v) { return v; };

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
    +     '<h2 class="section-title">Contact</h2>'
    +     '<div class="section-header-line" aria-hidden="true"></div>'
    +   '</div>'
    +   '<div class="contact-layout">'
    +     '<div class="contact-headline fade-in" data-delay="0">'
    +       '<h3 class="contact-big">Let\'s create<br/><em>something</em><br/>extraordinary.</h3>'
    +       '<div class="contact-availability-badge">● CURRENTLY OPEN FOR PRODUCTION &amp; FREELANCE</div>'
    +       '<p class="contact-subtext">Available for commercial cinematography, post-production supervision, documentary editing, and motion design worldwide.</p>'
    +       '<div class="contact-action-box">'
    +         '<a href="' + safeInquiryHref + '" class="btn-accent contact-cta-btn">Send Project Inquiry ↗</a>'
    +         '<button type="button" class="btn-outline contact-copy-btn" id="copyEmailBtn">Copy Email</button>'
    +         '<span class="contact-copy-status" id="copyEmailStatus" role="status" aria-live="polite"></span>'
    +       '</div>'
    +     '</div>'
    +     '<div class="contact-info fade-in" data-delay="200" id="contactInfo">'
    +       '<div class="contact-row">'
    +         '<span class="contact-label">'
    +           (icons.email ? '<img src="' + urlSafe(icons.email) + '" class="contact-icon" alt="" style="width:22px;height:22px;vertical-align:middle;margin-right:12px;opacity:0.85;">' : '')
    +           'Email</span>'
    +         '<a href="' + safeEmailHref + '" class="contact-value" id="contactEmail">' + safeEmail + '</a>'
    +       '</div>'
    +       '<div class="contact-divider" aria-hidden="true"></div>'
    +       '<div class="contact-row">'
    +         '<span class="contact-label">Hotline</span>'
    +         '<a href="' + safePhoneHref + '" class="contact-value" id="contactPhone">' + safePhoneDisplay + '</a>'
    +       '</div>'
    +       '<div class="contact-divider" aria-hidden="true"></div>'
    +       '<div class="contact-row">'
    +         '<span class="contact-label">'
    +           (icons.location ? '<img src="' + urlSafe(icons.location) + '" class="contact-icon" alt="" style="width:22px;height:22px;vertical-align:middle;margin-right:12px;opacity:0.85;">' : '')
    +           'Location</span>'
    +         '<span class="contact-value">' + safeContactLocation + '</span>'
    +       '</div>'
    +       '<div class="contact-divider" aria-hidden="true"></div>'
    +       '<div class="contact-links">'
    +         (safeLinkedinUrl ? '<a href="' + safeLinkedinUrl + '" target="_blank" rel="noopener noreferrer" class="contact-platform-link" id="linkedinLink">' + (icons.linkedin ? '<img src="' + urlSafe(icons.linkedin) + '" class="social-icon" alt="" style="width:30px;height:30px;vertical-align:middle;margin-right:8px;">' : '') + 'LinkedIn ↗</a>' : '')
    +         (safeBehanceUrl  ? '<a href="' + safeBehanceUrl  + '" target="_blank" rel="noopener noreferrer" class="contact-platform-link" id="behanceLink">'  + (icons.behance  ? '<img src="' + urlSafe(icons.behance)  + '" class="social-icon" alt="" style="width:30px;height:30px;vertical-align:middle;margin-right:8px;">' : '') + 'Behance ↗</a>'  : '')
    +         (safeYoutubeUrl  ? '<a href="' + safeYoutubeUrl  + '" target="_blank" rel="noopener noreferrer" class="contact-platform-link" id="youtubeLink">YouTube ↗</a>' : '')
    +         (safeInstagramUrl ? '<a href="' + safeInstagramUrl + '" target="_blank" rel="noopener noreferrer" class="contact-platform-link" id="instagramLink">Instagram ↗</a>' : '')
    +         (safeGithubUrl   ? '<a href="' + safeGithubUrl   + '" target="_blank" rel="noopener noreferrer" class="contact-platform-link" id="githubLink">GitHub ↗</a>' : '')
    +       '</div>'
    +     '</div>'
    +   '</div>'
    +   '<footer class="site-footer" role="contentinfo">'
    +     '<div class="footer-inner">'
    +       '<p class="footer-name">' + esc(p.fullName) + '</p>'
    +       '<p class="footer-copy">© ' + esc(c.copyrightYear || 2026) + ' · All rights reserved · ' + esc(p.location) + '</p>'
    +       '<p class="footer-slogan">' + esc(p.slogan) + '</p>'
    +     '</div>'
    +   '</footer>'
    + '</section>';

  var copyBtn = el('copyEmailBtn');
  var copyStatus = el('copyEmailStatus');
  if (copyBtn && copyStatus) {
    var statusTimer = null;
    copyBtn.addEventListener('click', function () {
      var emailStr = c.email || '';
      function showStatus(ok) {
        copyStatus.textContent = ok
          ? 'Copied ' + emailStr + ' to clipboard.'
          : 'Email: ' + emailStr;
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
