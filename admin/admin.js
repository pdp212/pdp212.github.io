(function () {
  'use strict';

  var state = {
    defaults: null,
    content: null,
    r2Manifest: [],
  };

  function el(id) { return document.getElementById(id); }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function isPlainObject(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }

  function mergeDeep(target, source) {
    if (!isPlainObject(target) || !isPlainObject(source)) return target;
    Object.keys(source).forEach(function (key) {
      var val = source[key];
      if (val === undefined) return;
      if (Array.isArray(val)) {
        target[key] = clone(val);
      } else if (isPlainObject(val)) {
        if (!isPlainObject(target[key])) target[key] = {};
        mergeDeep(target[key], val);
      } else {
        target[key] = val;
      }
    });
    return target;
  }

  function showStatus(message, isError) {
    var box = el('statusBanner');
    if (!box) return;
    box.textContent = message;
    box.className = 'alert ' + (isError ? 'alert-error' : 'alert-ok');
    box.hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function extractYouTubeId(urlOrId) {
    var s = String(urlOrId || '').trim();
    if (!s) return '';
    if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
    try {
      var u = new URL(s);
      if (u.hostname.indexOf('youtu.be') !== -1) {
        return u.pathname.replace(/^\/+/, '').slice(0, 11);
      }
      var v = u.searchParams.get('v');
      if (v) return v.slice(0, 11);
      var parts = u.pathname.split('/').filter(Boolean);
      var embedIdx = parts.indexOf('embed');
      if (embedIdx !== -1 && parts[embedIdx + 1]) return parts[embedIdx + 1].slice(0, 11);
    } catch (e) {}
    return s;
  }

  function showAuthErrorFromQuery() {
    var params = new URLSearchParams(window.location.search || '');
    var err = params.get('error');
    var setup = params.get('setup');
    var box = el('authError');
    if (setup === 'missing-oauth' && box) {
      box.textContent = 'Google OAuth chưa được cấu hình. Vui lòng làm theo hướng dẫn màu vàng bên dưới.';
      box.hidden = false;
      return;
    }
    if (!err || !box) return;
    var map = {
      oauth_denied: 'Bạn đã hủy đăng nhập Google.',
      invalid_state: 'Phiên đăng nhập hết hạn hoặc không hợp lệ. Vui lòng bấm đăng nhập lại.',
      token_exchange: 'Không thể xác thực mã với Google. Kiểm tra lại Client Secret & Redirect URI.',
      userinfo: 'Không đọc được thông tin tài khoản Google.',
      unauthorized: 'Email ' + (params.get('email') || '') + ' không có quyền quản trị trang này.',
      server: 'Lỗi máy chủ khi đăng nhập Google. Vui lòng thử lại.',
    };
    box.textContent = map[err] || 'Đăng nhập thất bại.';
    box.hidden = false;
  }

  function populateForm() {
    var c = state.content;
    var p = c.profile || {};
    var pVi = p.vi || {};
    el('prof_fullName').value = p.fullName || '';
    el('prof_workplace').value = p.workplace || '';
    el('prof_nameLine1').value = p.nameLine1 || '';
    el('prof_nameLine2').value = p.nameLine2 || '';
    el('prof_role').value = p.role || '';
    el('prof_role_vi').value = pVi.role || '';
    el('prof_slogan').value = p.slogan || '';
    el('prof_slogan_vi').value = pVi.slogan || '';
    el('prof_location').value = p.location || '';
    el('prof_heroVertText').value = p.heroVertText || '';
    el('prof_heroVertText_vi').value = pVi.heroVertText || '';

    var a = c.about || {};
    var aVi = a.vi || {};
    el('about_eyebrow').value = a.eyebrow || '';
    el('about_eyebrow_vi').value = aVi.eyebrow || '';
    el('about_h1').value = a.headlineLine1 || '';
    el('about_h1_vi').value = aVi.headlineLine1 || '';
    el('about_h2').value = a.headlineLine2 || '';
    el('about_h2_vi').value = aVi.headlineLine2 || '';
    el('about_bio_en').value = Array.isArray(a.bio) ? a.bio.join('\n\n') : '';
    el('about_bio_vi').value = Array.isArray(aVi.bio) ? aVi.bio.join('\n\n') : '';
    el('about_skills_en').value = Array.isArray(a.skills) ? a.skills.join('\n') : '';
    el('about_skills_vi').value = Array.isArray(aVi.skills) ? aVi.skills.join('\n') : '';

    var ct = c.contact || {};
    var soc = ct.socials || {};
    el('contact_email').value = ct.email || '';
    el('contact_phone').value = ct.phone || '';
    el('contact_location').value = ct.location || '';
    el('contact_year').value = ct.copyrightYear || 2026;
    el('soc_linkedin').value = soc.linkedin || '';
    el('soc_behance').value = soc.behance || '';
    el('soc_youtube').value = soc.youtube || '';
    el('soc_instagram').value = soc.instagram || '';
    el('soc_github').value = soc.github || '';

    renderSkillBarsEditor();
    renderR2ProjectsEditor();
    renderExternalProjectsEditor();
  }

  function renderSkillBarsEditor() {
    var wrap = el('skillBarsList');
    wrap.innerHTML = '';
    var a = state.content.about;
    a.vi = a.vi || {};
    a.skillBars = Array.isArray(a.skillBars) ? a.skillBars : [];
    a.vi.skillBars = Array.isArray(a.vi.skillBars) ? a.vi.skillBars : [];

    a.skillBars.forEach(function (bar, idx) {
      var viBar = a.vi.skillBars[idx] || { label: '' };
      var row = document.createElement('div');
      row.className = 'skill-row';
      row.innerHTML = ''
        + '<label class="field"><span>Kỹ năng ' + (idx + 1) + ' (EN)</span><input type="text" data-sb-en="' + idx + '" value="' + escAttr(bar.label) + '"/></label>'
        + '<label class="field"><span>Kỹ năng ' + (idx + 1) + ' (VI)</span><input type="text" data-sb-vi="' + idx + '" value="' + escAttr(viBar.label) + '"/></label>'
        + '<label class="field"><span>Độ dài (%)</span><input type="number" min="10" max="100" data-sb-lvl="' + idx + '" value="' + (parseInt(bar.level, 10) || 80) + '"/></label>';
      wrap.appendChild(row);
    });
  }

  function escAttr(v) {
    return String(v === undefined || v === null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function renderR2ProjectsEditor() {
    var wrap = el('r2ProjectsList');
    wrap.innerHTML = '';
    var r2Meta = (state.content.projects && state.content.projects.r2Meta) || {};

    state.r2Manifest.forEach(function (entry) {
      var key = entry.key;
      var meta = r2Meta[key] || {};
      var cats = Array.isArray(meta.categories) ? meta.categories : ['post-production'];
      var card = document.createElement('div');
      card.className = 'project-card';
      card.dataset.r2Key = key;
      card.innerHTML = ''
        + '<div class="project-card-head">'
        +   '<span class="project-key">' + escAttr(entry.name || key) + ' <small style="color:var(--muted);font-weight:400;">(' + escAttr(key) + ')</small></span>'
        + '</div>'
        + '<div class="chip-checks">'
        +   '<label><input type="checkbox" data-r2-cat="production" ' + (cats.indexOf('production') !== -1 ? 'checked' : '') + '/> Sản xuất (PRO)</label>'
        +   '<label><input type="checkbox" data-r2-cat="post-production" ' + (cats.indexOf('post-production') !== -1 ? 'checked' : '') + '/> Hậu kỳ (POST)</label>'
        + '</div>'
        + '<div class="grid-2">'
        +   '<label class="field"><span>Vai trò (EN)</span><input type="text" data-r2-field="role" value="' + escAttr(meta.role) + '"/></label>'
        +   '<label class="field"><span>Vai trò (VI)</span><input type="text" data-r2-field="role_vi" value="' + escAttr(meta.role_vi) + '"/></label>'
        +   '<label class="field"><span>Khách hàng (Client)</span><input type="text" data-r2-field="client" value="' + escAttr(meta.client) + '"/></label>'
        +   '<label class="field"><span>Đối tác / Studio</span><input type="text" data-r2-field="partner" value="' + escAttr(meta.partner) + '"/></label>'
        +   '<label class="field"><span>Thời gian (EN)</span><input type="text" data-r2-field="date" value="' + escAttr(meta.date) + '"/></label>'
        +   '<label class="field"><span>Thời gian (VI)</span><input type="text" data-r2-field="date_vi" value="' + escAttr(meta.date_vi) + '"/></label>'
        +   '<label class="field"><span>Bàn giao (EN)</span><input type="text" data-r2-field="deliverables" value="' + escAttr(meta.deliverables) + '"/></label>'
        +   '<label class="field"><span>Bàn giao (VI)</span><input type="text" data-r2-field="deliverables_vi" value="' + escAttr(meta.deliverables_vi) + '"/></label>'
        +   '<label class="field"><span>Thiết bị (Camera &amp; Rig)</span><input type="text" data-r2-field="gear" value="' + escAttr(meta.gear) + '"/></label>'
        +   '<label class="field"><span>Màu / Quy trình (EN)</span><input type="text" data-r2-field="colorWorkflow" value="' + escAttr(meta.colorWorkflow) + '"/></label>'
        +   '<label class="field"><span>Màu / Quy trình (VI)</span><input type="text" data-r2-field="colorWorkflow_vi" value="' + escAttr(meta.colorWorkflow_vi) + '"/></label>'
        + '</div>';
      wrap.appendChild(card);
    });
  }

  function renderExternalProjectsEditor() {
    var wrap = el('externalProjectsList');
    wrap.innerHTML = '';
    var list = (state.content.projects && state.content.projects.externalProjects) || [];

    list.forEach(function (item, idx) {
      var cats = Array.isArray(item.categories) ? item.categories : ['production'];
      var posterUrl = item.poster || '';
      var card = document.createElement('div');
      card.className = 'project-card';
      card.dataset.extIdx = String(idx);
      card.innerHTML = ''
        + '<div class="project-card-head">'
        +   '<span class="project-key">' + (idx + 1) + '. ' + escAttr(item.name || 'Dự án mới') + '</span>'
        +   '<div style="display:flex;gap:6px;">'
        +     (idx > 0 ? '<button type="button" class="btn btn-ghost btn-sm" data-move-up="' + idx + '">↑</button>' : '')
        +     (idx < list.length - 1 ? '<button type="button" class="btn btn-ghost btn-sm" data-move-down="' + idx + '">↓</button>' : '')
        +     '<button type="button" class="btn btn-danger btn-sm" data-delete-ext="' + idx + '">Xóa</button>'
        +   '</div>'
        + '</div>'
        + '<div class="chip-checks">'
        +   '<label><input type="checkbox" data-ext-cat="production" ' + (cats.indexOf('production') !== -1 ? 'checked' : '') + '/> Sản xuất (PRO)</label>'
        +   '<label><input type="checkbox" data-ext-cat="post-production" ' + (cats.indexOf('post-production') !== -1 ? 'checked' : '') + '/> Hậu kỳ (POST)</label>'
        + '</div>'
        + '<div class="grid-2">'
        +   '<label class="field"><span>Tên dự án</span><input type="text" data-ext-field="name" value="' + escAttr(item.name) + '"/></label>'
        +   '<label class="field"><span>Tag ngắn (MUSIC, SHORT FILM...)</span><input type="text" data-ext-field="tag" value="' + escAttr(item.tag || 'MUSIC') + '"/></label>'
        +   '<label class="field"><span>Link YouTube (hoặc Video ID)</span><input type="text" data-ext-field="url" value="' + escAttr(item.url || '') + '"/></label>'
        +   '<label class="field"><span>Link Behance (tùy chọn)</span><input type="text" data-ext-field="behanceUrl" value="' + escAttr(item.behanceUrl || '') + '"/></label>'
        +   '<label class="field"><span>Vai trò (EN)</span><input type="text" data-ext-field="role" value="' + escAttr(item.role || '') + '"/></label>'
        +   '<label class="field"><span>Vai trò (VI)</span><input type="text" data-ext-field="role_vi" value="' + escAttr(item.role_vi || '') + '"/></label>'
        +   '<label class="field"><span>Khách hàng (Client)</span><input type="text" data-ext-field="client" value="' + escAttr(item.client || '') + '"/></label>'
        +   '<label class="field"><span>Đối tác / Studio</span><input type="text" data-ext-field="partner" value="' + escAttr(item.partner || '') + '"/></label>'
        +   '<label class="field"><span>Thời gian (EN)</span><input type="text" data-ext-field="date" value="' + escAttr(item.date || '') + '"/></label>'
        +   '<label class="field"><span>Thời gian (VI)</span><input type="text" data-ext-field="date_vi" value="' + escAttr(item.date_vi || '') + '"/></label>'
        +   '<label class="field"><span>Thiết bị (Gear)</span><input type="text" data-ext-field="gear" value="' + escAttr(item.gear || '') + '"/></label>'
        +   '<label class="field"><span>Ảnh Poster URL</span><input type="text" data-ext-field="poster" value="' + escAttr(posterUrl) + '"/></label>'
        + '</div>'
        + '<div class="upload-row">'
        +   (posterUrl ? '<img class="poster-preview" src="' + escAttr(posterUrl.charAt(0) === '/' || /^https?:/.test(posterUrl) ? posterUrl : '/' + posterUrl) + '" alt="Poster preview" />' : '')
        +   '<label class="btn btn-ghost btn-sm" style="cursor:pointer;">Tải ảnh poster lên R2<input type="file" accept="image/webp,image/jpeg,image/png" hidden data-upload-ext="' + idx + '" /></label>'
        + '</div>';
      wrap.appendChild(card);
    });

    wrap.querySelectorAll('[data-delete-ext]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        collectFormIntoState();
        var i = parseInt(btn.getAttribute('data-delete-ext'), 10);
        if (!window.confirm('Xóa dự án này khỏi danh sách?')) return;
        state.content.projects.externalProjects.splice(i, 1);
        renderExternalProjectsEditor();
      });
    });

    wrap.querySelectorAll('[data-move-up]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        collectFormIntoState();
        var i = parseInt(btn.getAttribute('data-move-up'), 10);
        var arr = state.content.projects.externalProjects;
        var tmp = arr[i - 1]; arr[i - 1] = arr[i]; arr[i] = tmp;
        renderExternalProjectsEditor();
      });
    });

    wrap.querySelectorAll('[data-move-down]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        collectFormIntoState();
        var i = parseInt(btn.getAttribute('data-move-down'), 10);
        var arr = state.content.projects.externalProjects;
        var tmp = arr[i + 1]; arr[i + 1] = arr[i]; arr[i] = tmp;
        renderExternalProjectsEditor();
      });
    });

    wrap.querySelectorAll('[data-upload-ext]').forEach(function (input) {
      input.addEventListener('change', function () {
        var file = input.files && input.files[0];
        if (!file) return;
        var i = parseInt(input.getAttribute('data-upload-ext'), 10);
        var fd = new FormData();
        fd.append('file', file);
        showStatus('Đang tải ảnh lên Cloudflare R2...', false);
        fetch('/api/cms/upload', { method: 'POST', body: fd })
          .then(function (r) { return r.json(); })
          .then(function (res) {
            if (!res.ok) throw new Error(res.error || 'Upload failed');
            collectFormIntoState();
            state.content.projects.externalProjects[i].poster = res.url;
            renderExternalProjectsEditor();
            showStatus('Đã tải ảnh poster lên R2! Hãy bấm "Lưu & Cập nhật web" để áp dụng.', false);
          })
          .catch(function (err) {
            showStatus('Lỗi tải ảnh: ' + err.message, true);
          });
      });
    });
  }

  function collectFormIntoState() {
    var c = state.content;
    c.profile = c.profile || {};
    c.profile.vi = c.profile.vi || {};
    c.profile.fullName = el('prof_fullName').value.trim();
    c.profile.workplace = el('prof_workplace').value.trim();
    c.profile.nameLine1 = el('prof_nameLine1').value.trim();
    c.profile.nameLine2 = el('prof_nameLine2').value.trim();
    c.profile.role = el('prof_role').value.trim();
    c.profile.vi.role = el('prof_role_vi').value.trim();
    c.profile.slogan = el('prof_slogan').value.trim();
    c.profile.vi.slogan = el('prof_slogan_vi').value.trim();
    c.profile.location = el('prof_location').value.trim();
    c.profile.heroVertText = el('prof_heroVertText').value.trim();
    c.profile.vi.heroVertText = el('prof_heroVertText_vi').value.trim();

    c.about = c.about || {};
    c.about.vi = c.about.vi || {};
    c.about.eyebrow = el('about_eyebrow').value.trim();
    c.about.vi.eyebrow = el('about_eyebrow_vi').value.trim();
    c.about.headlineLine1 = el('about_h1').value.trim();
    c.about.vi.headlineLine1 = el('about_h1_vi').value.trim();
    c.about.headlineLine2 = el('about_h2').value.trim();
    c.about.vi.headlineLine2 = el('about_h2_vi').value.trim();
    c.about.bio = el('about_bio_en').value.split(/\n\s*\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    c.about.vi.bio = el('about_bio_vi').value.split(/\n\s*\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    c.about.skills = el('about_skills_en').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    c.about.vi.skills = el('about_skills_vi').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);

    document.querySelectorAll('[data-sb-en]').forEach(function (inp) {
      var i = parseInt(inp.getAttribute('data-sb-en'), 10);
      c.about.skillBars[i] = c.about.skillBars[i] || {};
      c.about.skillBars[i].label = inp.value.trim();
    });
    document.querySelectorAll('[data-sb-vi]').forEach(function (inp) {
      var i = parseInt(inp.getAttribute('data-sb-vi'), 10);
      c.about.vi.skillBars = c.about.vi.skillBars || [];
      c.about.vi.skillBars[i] = c.about.vi.skillBars[i] || {};
      c.about.vi.skillBars[i].label = inp.value.trim();
    });
    document.querySelectorAll('[data-sb-lvl]').forEach(function (inp) {
      var i = parseInt(inp.getAttribute('data-sb-lvl'), 10);
      c.about.skillBars[i] = c.about.skillBars[i] || {};
      c.about.skillBars[i].level = Math.max(10, Math.min(100, parseInt(inp.value, 10) || 80));
    });

    c.contact = c.contact || {};
    c.contact.socials = c.contact.socials || {};
    c.contact.email = el('contact_email').value.trim();
    c.contact.phone = el('contact_phone').value.trim();
    c.contact.location = el('contact_location').value.trim();
    c.contact.copyrightYear = parseInt(el('contact_year').value, 10) || 2026;
    c.contact.socials.linkedin = el('soc_linkedin').value.trim();
    c.contact.socials.behance = el('soc_behance').value.trim();
    c.contact.socials.youtube = el('soc_youtube').value.trim();
    c.contact.socials.instagram = el('soc_instagram').value.trim();
    c.contact.socials.github = el('soc_github').value.trim();

    c.projects = c.projects || { r2Meta: {}, externalProjects: [] };
    c.projects.r2Meta = c.projects.r2Meta || {};

    document.querySelectorAll('#r2ProjectsList .project-card').forEach(function (card) {
      var key = card.dataset.r2Key;
      var meta = clone(c.projects.r2Meta[key] || {});
      var cats = [];
      card.querySelectorAll('[data-r2-cat]').forEach(function (cb) {
        if (cb.checked) cats.push(cb.getAttribute('data-r2-cat'));
      });
      meta.categories = cats.length ? cats : ['production'];
      card.querySelectorAll('[data-r2-field]').forEach(function (inp) {
        var f = inp.getAttribute('data-r2-field');
        meta[f] = inp.value.trim() || null;
      });
      c.projects.r2Meta[key] = meta;
    });

    var nextExt = [];
    document.querySelectorAll('#externalProjectsList .project-card').forEach(function (card) {
      var i = parseInt(card.dataset.extIdx, 10);
      var existing = clone(c.projects.externalProjects[i] || {});
      var cats = [];
      card.querySelectorAll('[data-ext-cat]').forEach(function (cb) {
        if (cb.checked) cats.push(cb.getAttribute('data-ext-cat'));
      });
      existing.categories = cats.length ? cats : ['production'];
      existing.mediaType = 'youtube';
      card.querySelectorAll('[data-ext-field]').forEach(function (inp) {
        var f = inp.getAttribute('data-ext-field');
        existing[f] = inp.value.trim() || null;
      });
      existing.youtubeId = extractYouTubeId(existing.url || existing.youtubeId);
      if (existing.youtubeId && (!existing.url || existing.url === existing.youtubeId)) {
        existing.url = 'https://www.youtube.com/watch?v=' + existing.youtubeId;
      }
      if (!existing.id) {
        existing.id = 'yt-' + Date.now() + '-' + i;
        existing.key = existing.id;
      }
      nextExt.push(existing);
    });
    c.projects.externalProjects = nextExt;
  }

  function bindTabs() {
    document.querySelectorAll('.tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = btn.getAttribute('data-tab');
        document.querySelectorAll('.tab-btn').forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        document.querySelectorAll('.tab-panel').forEach(function (p) {
          p.hidden = p.getAttribute('data-panel') !== target;
        });
      });
    });
  }

  function bindCopyButtons() {
    document.querySelectorAll('[data-copy-target]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = el(btn.getAttribute('data-copy-target'));
        if (!target) return;
        navigator.clipboard.writeText(target.textContent.trim()).then(function () {
          var prev = btn.textContent;
          btn.textContent = 'Đã chép';
          setTimeout(function () { btn.textContent = prev; }, 1600);
        });
      });
    });
  }

  async function init() {
    bindTabs();
    bindCopyButtons();
    showAuthErrorFromQuery();

    // Load build-generated defaults first (always works even on local preview)
    try {
      var defRes = await fetch('/admin/defaults.json', { cache: 'no-store' });
      if (defRes.ok) {
        var defPayload = await defRes.json();
        state.defaults = defPayload;
        state.r2Manifest = defPayload.r2Manifest || [];
      }
    } catch (e) {}

    // Check auth status from Worker
    var auth = { oauthConfigured: false, authenticated: false, adminEmail: 'phanducphat2310@gmail.com', callbackUrl: window.location.origin + '/auth/callback' };
    try {
      var authRes = await fetch('/api/auth/me', { cache: 'no-store' });
      if (authRes.ok) {
        auth = await authRes.json();
      }
    } catch (e) {}

    el('loadingView').hidden = true;
    el('allowedEmailHint').textContent = auth.adminEmail || 'phanducphat2310@gmail.com';
    el('originVal').textContent = window.location.origin;
    el('callbackVal').textContent = auth.callbackUrl || (window.location.origin + '/auth/callback');

    if (!auth.authenticated) {
      el('loginView').hidden = false;
      if (!auth.oauthConfigured) {
        el('oauthSetupBox').hidden = false;
      }
      return;
    }

    el('topbarActions').hidden = false;
    el('userEmail').textContent = (auth.user && auth.user.email) || auth.adminEmail;
    el('editorView').hidden = false;

    state.content = clone(state.defaults ? state.defaults.content : { profile: {}, about: {}, contact: {}, projects: { r2Meta: {}, externalProjects: [] } });

    try {
      var cmsRes = await fetch('/api/cms/content', { cache: 'no-store' });
      if (cmsRes.ok) {
        var cmsPayload = await cmsRes.json();
        if (cmsPayload.content) {
          mergeDeep(state.content, cmsPayload.content);
        }
        if (cmsPayload.updatedAt) {
          el('lastSavedMeta').textContent = 'Lưu lần cuối: ' + new Date(cmsPayload.updatedAt).toLocaleString('vi-VN');
        }
      }
    } catch (e) {}

    populateForm();

    el('addExternalProjectBtn').addEventListener('click', function () {
      collectFormIntoState();
      state.content.projects.externalProjects.unshift({
        id: 'yt-' + Date.now(),
        key: 'yt-' + Date.now(),
        mediaType: 'youtube',
        youtubeId: '',
        url: '',
        tag: 'MUSIC',
        name: 'Dự án mới',
        categories: ['production'],
        role: 'Camera Operator',
        role_vi: 'Quay phim',
        client: '',
        partner: '',
        date: '2026',
        gear: '',
        poster: '',
      });
      renderExternalProjectsEditor();
    });

    el('saveBtn').addEventListener('click', async function () {
      collectFormIntoState();
      var btn = el('saveBtn');
      btn.disabled = true;
      btn.textContent = 'Đang lưu...';
      try {
        var res = await fetch('/api/cms/content', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(state.content),
        });
        var payload = await res.json();
        if (!res.ok || !payload.ok) throw new Error(payload.error || 'Save failed');
        el('lastSavedMeta').textContent = 'Lưu lần cuối: ' + new Date(payload.updatedAt).toLocaleString('vi-VN');
        showStatus('Đã lưu thành công! Mở alopdp.com để xem thay đổi ngay lập tức.', false);
      } catch (err) {
        showStatus('Lỗi lưu nội dung: ' + err.message, true);
      } finally {
        btn.disabled = false;
        btn.textContent = 'Lưu & Cập nhật web';
      }
    });

    el('resetBtn').addEventListener('click', async function () {
      if (!window.confirm('Khôi phục toàn bộ nội dung về mặc định ban đầu trong code?')) return;
      try {
        var res = await fetch('/api/cms/reset', { method: 'POST' });
        var payload = await res.json();
        if (!res.ok || !payload.ok) throw new Error(payload.error || 'Reset failed');
        state.content = clone(state.defaults.content);
        populateForm();
        el('lastSavedMeta').textContent = '';
        showStatus('Đã khôi phục về dữ liệu mặc định!', false);
      } catch (err) {
        showStatus('Lỗi khôi phục: ' + err.message, true);
      }
    });

    el('logoutBtn').addEventListener('click', async function () {
      await fetch('/auth/logout', { method: 'POST' });
      window.location.reload();
    });
  }

  init();
})();
