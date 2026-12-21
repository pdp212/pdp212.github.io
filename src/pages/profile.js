/**
 * src/pages/profile.js — PROFILE Page View
 * Comprehensive profile combining creative biography, education, competencies, and AI generative pipeline
 */

function renderProfilePage() {
  var a = PORTFOLIO_DATA.about;
  var container = el('page-profile');
  if (!container) return;

  var esc = typeof escapeHtml === 'function' ? escapeHtml : function (v) { return v; };
  var urlSafe = typeof safeUrl === 'function' ? safeUrl : function (v) { return v; };
  var isVi = window.I18n && window.I18n.getLang() === 'vi';
  var tr = (window.I18n && window.I18n.t) ? window.I18n.t : function (_, fb) { return fb; };
  var viData = (isVi && a.vi) ? a.vi : null;

  var bioList = (viData && Array.isArray(viData.bio)) ? viData.bio : a.bio;
  var bioHtml = bioList.map(function (para) {
    return '<p>' + parseMarkdown(para) + '</p>';
  }).join('');

  var skillList = (viData && Array.isArray(viData.skills)) ? viData.skills : a.skills;
  var skillHtml = skillList.map(function (skill, i) {
    return '<span class="skill-item" role="listitem">' + esc(skill) + '</span>'
      + (i < skillList.length - 1 ? '<span class="skill-sep" aria-hidden="true">|</span>' : '');
  }).join('');

  var barsHtml = a.skillBars.map(function (bar, idx) {
    var level = parseInt(bar.level, 10) || 0;
    var labelText = (viData && Array.isArray(viData.skillBars) && viData.skillBars[idx] && viData.skillBars[idx].label)
      ? viData.skillBars[idx].label
      : bar.label;
    return ''
      + '<div class="skill-bar-item">'
      +   '<div class="skill-bar-header">'
      +     '<span class="skill-bar-label">' + esc(labelText) + '</span>'
      +   '</div>'
      +   '<div class="skill-bar">'
      +     '<div class="skill-fill" style="--fill:' + level + '%"></div>'
      +   '</div>'
      + '</div>';
  }).join('');

  var eduHtml = a.education.map(function (edu, idx) {
    var viEdu = (viData && Array.isArray(viData.education) && viData.education[idx]) ? viData.education[idx] : {};
    var iconUrl = edu.icon ? urlSafe(edu.icon) : '';
    var iconHtml = iconUrl
      ? '<img src="' + iconUrl + '" alt="" class="edu-icon-img" loading="lazy" style="width:70px;height:70px;object-fit:contain;opacity:0.9;margin-right:4px;">'
      : '<span class="edu-icon" aria-hidden="true">◈</span>';
    var periodText = viEdu.period || edu.period;
    var periodStr = periodText ? ' · ' + esc(periodText) : '';
    return ''
      + '<div class="edu-card">'
      +   iconHtml
      +   '<div>'
      +     '<p class="edu-degree">' + esc(viEdu.degree || edu.degree) + '</p>'
      +     '<p class="edu-school">' + esc(viEdu.school || edu.school) + periodStr + '</p>'
      +   '</div>'
      + '</div>';
  }).join('');

  var expList = Array.isArray(a.experience) ? a.experience : [];
  var expHtml = expList.length
    ? '<div class="experience-block fade-in" data-delay="150">'
      +   '<p class="skills-eyebrow">' + esc(tr('profile.experience', 'Work Experience')) + '</p>'
      +   expList.map(function (exp, idx) {
            var viExp = (viData && Array.isArray(viData.experience) && viData.experience[idx]) ? viData.experience[idx] : {};
            var pos = viExp.position || exp.position;
            var company = viExp.company || exp.company;
            var period = viExp.period || exp.period;
            var loc = viExp.location || exp.location;
            var respArr = Array.isArray(viExp.responsibilities) && viExp.responsibilities.length ? viExp.responsibilities : exp.responsibilities;
            var metaParts = [period, loc].filter(Boolean).map(esc).join(' · ');
            var respHtml = Array.isArray(respArr) && respArr.length
              ? '<ul class="exp-list">' + respArr.map(function (item) {
                  return '<li>' + esc(item) + '</li>';
                }).join('') + '</ul>'
              : '';
            return ''
              + '<article class="exp-card">'
              +   '<div class="exp-header">'
              +     '<div>'
              +       '<h4 class="exp-position">' + esc(pos) + '</h4>'
              +       '<p class="exp-company">' + esc(company) + '</p>'
              +     '</div>'
              +     (metaParts ? '<span class="exp-meta">' + metaParts + '</span>' : '')
              +   '</div>'
              +   respHtml
              + '</article>';
          }).join('')
      + '</div>'
    : '';

  var aiVi = (viData && viData.ai) ? viData.ai : null;
  var p1 = (aiVi && aiVi.pillars && aiVi.pillars[0]) || {};
  var p2 = (aiVi && aiVi.pillars && aiVi.pillars[1]) || {};
  var p3 = (aiVi && aiVi.pillars && aiVi.pillars[2]) || {};

  container.innerHTML = ''
    + '<section class="section about-section" aria-label="Profile and Background">'
    +   '<div class="section-header fade-in">'
    +     '<div class="section-header-line-left" aria-hidden="true"></div>'
    +     '<h2 class="section-title">' + esc(tr('profile.title', 'Profile')) + '</h2>'
    +     '<div class="section-header-line" aria-hidden="true"></div>'
    +   '</div>'
    +   '<div class="about-layout">'
    +     '<div class="about-text fade-in" data-delay="0">'
    +       '<p class="about-eyebrow">' + esc((viData && viData.eyebrow) || a.eyebrow) + '</p>'
    +       '<h3 class="about-headline">' + esc((viData && viData.headlineLine1) || a.headlineLine1) + '<br/><em>' + esc((viData && viData.headlineLine2) || a.headlineLine2) + '</em></h3>'
    +       '<div class="about-body">' + bioHtml + '</div>'
    +     '</div>'
    +     '<div class="about-skills fade-in" data-delay="200">'
    +       '<p class="skills-eyebrow">' + esc(tr('profile.competencies', 'Core Competencies')) + '</p>'
    +       '<div class="skills-text" role="list">' + skillHtml + '</div>'
    +       '<div class="skills-grid" aria-hidden="true">' + barsHtml + '</div>'
    +       '<div class="education-cards">' + eduHtml + '</div>'
    +     '</div>'
    +   '</div>'
    +   expHtml
    +   '<div class="profile-ai-divider" aria-hidden="true"></div>'
    +   '<div class="ai-layout">'
    +     '<div class="ai-intro fade-in" data-delay="0">'
    +       '<p class="ai-eyebrow">' + esc((aiVi && aiVi.eyebrow) || tr('profile.aiEyebrow', 'The Next Layer of Production')) + '</p>'
    +       '<h3 class="ai-headline">' + esc((aiVi && aiVi.headlineLine1) || tr('profile.aiHeadline1', 'Where Human Craft')) + '<br/><em>' + esc((aiVi && aiVi.headlineLine2) || tr('profile.aiHeadline2', 'Meets Machine Intelligence')) + '</em></h3>'
    +       '<p class="ai-body">' + esc((aiVi && aiVi.body) || tr('profile.aiBody')) + '</p>'
    +     '</div>'
    +     '<div class="ai-pillars">'
    +       '<div class="ai-pillar fade-in" data-delay="0">'
    +         '<div class="ai-pillar-number" aria-hidden="true">I</div>'
    +         '<div class="ai-pillar-content">'
    +           '<h4 class="ai-pillar-title">' + esc(p1.title || tr('profile.aiPillar1Title', 'AI Workflow Automation')) + '</h4>'
    +           '<p class="ai-pillar-desc">' + esc(p1.desc || tr('profile.aiPillar1Desc')) + '</p>'
    +         '</div>'
    +       '</div>'
    +       '<div class="ai-pillar fade-in" data-delay="100">'
    +         '<div class="ai-pillar-number" aria-hidden="true">II</div>'
    +         '<div class="ai-pillar-content">'
    +           '<h4 class="ai-pillar-title">' + esc(p2.title || tr('profile.aiPillar2Title', 'Generative AI Tools')) + '</h4>'
    +           '<p class="ai-pillar-desc">' + esc(p2.desc || tr('profile.aiPillar2Desc')) + '</p>'
    +         '</div>'
    +       '</div>'
    +       '<div class="ai-pillar fade-in" data-delay="200">'
    +         '<div class="ai-pillar-number" aria-hidden="true">III</div>'
    +         '<div class="ai-pillar-content">'
    +           '<h4 class="ai-pillar-title">' + esc(p3.title || tr('profile.aiPillar3Title', 'Vibe Coding — Python & Manim')) + '</h4>'
    +           '<p class="ai-pillar-desc">' + esc(p3.desc || tr('profile.aiPillar3Desc')) + '</p>'
    +         '</div>'
    +       '</div>'
    +     '</div>'
    +     '<div class="ai-code-block fade-in" data-delay="300" role="img" aria-label="Python Manim code example">'
    +       '<div class="code-header">'
    +         '<span class="code-dot red"    aria-hidden="true"></span>'
    +         '<span class="code-dot yellow" aria-hidden="true"></span>'
    +         '<span class="code-dot green"  aria-hidden="true"></span>'
    +         '<span class="code-filename">cinematic_title.py — Manim Scene</span>'
    +       '</div>'
    +       '<pre class="code-body"><code><span class="code-kw">from</span> manim <span class="code-kw">import</span> *'
    + '\n\n<span class="code-kw">class</span> <span class="code-fn">CinematicTitle</span>(Scene):'
    + '\n    <span class="code-kw">def</span> <span class="code-fn">construct</span>(self):'
    + '\n        title = Text('
    + '\n            <span class="code-str">"PHAN DUC PHAT"</span>,'
    + '\n            font=<span class="code-str">"Roboto"</span>,'
    + '\n            color=<span class="code-str">"#C5A880"</span>'
    + '\n        )'
    + '\n        line = Line(LEFT*<span class="code-num">3</span>, RIGHT*<span class="code-num">3</span>)'
    + '\n        line.set_color(<span class="code-str">"#8E8E93"</span>)'
    + '\n\n        self.play(Write(title), run_time=<span class="code-num">2</span>)'
    + '\n        self.play(Create(line))'
    + '\n        self.wait(<span class="code-num">1</span>)</code></pre>'
    +     '</div>'
    +     '<div class="ai-quote fade-in" data-delay="400">'
    +       '<blockquote>'
    +         '<p>' + esc((aiVi && aiVi.quote) || tr('profile.aiQuote', '"Code is just another brush. Logic is just another lens."')) + '</p>'
    +         '<cite>— P.Đ.Phát</cite>'
    +       '</blockquote>'
    +     '</div>'
    +   '</div>'
    + '</section>';

  // Enhance code copy button
  if (typeof renderAI === 'function') renderAI();
}
