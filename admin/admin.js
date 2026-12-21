(function () {
  'use strict';

  var CHUNK_SIZE = 8 * 1024 * 1024; // 8 MB multipart chunks

  var state = {
    defaults: null,
    content: null,
    r2Manifest: [],
    openKey: null,       // currently expanded accordion item key (e.g. "r2:can2016..." | "up:0" | "ext:0")
    projFilter: 'all',   // all | r2 | youtube | gdrive
    newSource: 'gdrive', // gdrive | youtube | upload
    dirty: false,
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

  function escAttr(v) {
    return String(v === undefined || v === null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function setDirty(isDirty) {
    state.dirty = !!isDirty;
    var dot = el('unsavedDot');
    if (dot) dot.hidden = !state.dirty;
  }

  function showStatus(message, isError) {
    var box = el('statusBanner');
    if (!box) return;
    box.textContent = message;
    box.className = 'alert ' + (isError ? 'alert-error' : 'alert-ok');
    box.hidden = false;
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
    return '';
  }

  function extractDriveFileId(input) {
    var s = String(input || '').trim();
    if (!s) return '';
    if (/^[a-zA-Z0-9_-]{20,}$/.test(s) && s.indexOf('/') === -1 && s.indexOf('.') === -1) {
      return s;
    }
    var m1 = s.match(/\/file\/d\/([a-zA-Z0-9_-]+)/i);
    if (m1 && m1[1]) return m1[1];
    var m2 = s.match(/[?&]id=([a-zA-Z0-9_-]+)/i);
    if (m2 && m2[1] && /drive\.google\.com|docs\.google\.com/i.test(s)) return m2[1];
    return '';
  }

  function driveThumbUrl(driveId) {
    return driveId ? ('https://drive.google.com/thumbnail?id=' + driveId + '&sz=w1600') : '';
  }

  function ytThumbUrl(ytId) {
    return ytId ? ('https://i.ytimg.com/vi/' + ytId + '/hqdefault.jpg') : '';
  }

  function normalizePosterPreview(poster, mediaType, ytId, driveId) {
    var raw = String(poster || '').trim();
    if (raw) {
      if (/drive\.google\.com|docs\.google\.com/i.test(raw)) {
        var pid = extractDriveFileId(raw);
        if (pid) return driveThumbUrl(pid);
      }
      if (raw.charAt(0) === '/' || /^https?:\/\//i.test(raw)) return raw;
      return '/' + raw;
    }
    if (mediaType === 'gdrive' && driveId) return driveThumbUrl(driveId);
    if (mediaType === 'youtube' && ytId) return ytThumbUrl(ytId);
    return '';
  }

  function showAuthErrorFromQuery() {
    var params = new URLSearchParams(window.location.search || '');
    var err = params.get('error');
    var setup = params.get('setup');
    var box = el('authError');
    if (setup === 'missing-oauth' && box) {
      box.textContent = 'Google OAuth chưa được cấu hình. Vui lòng xem hướng dẫn bên dưới.';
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

  // ── Multipart Video Upload to Cloudflare R2 ──
  async function uploadVideoToR2(file, onProgress) {
    var contentType = file.type || 'video/mp4';
    if (file.size <= CHUNK_SIZE) {
      if (onProgress) onProgress(5, 'Đang tải video lên Cloudflare R2...');
      var singleRes = await fetch('/api/cms/video/single', {
        method: 'PUT',
        headers: {
          'Content-Type': contentType,
          'X-File-Name': file.name || 'video.mp4',
        },
        body: file,
      });
      var singleJson = await singleRes.json();
      if (!singleRes.ok || !singleJson.ok) {
        throw new Error(singleJson.error || 'Tải video thất bại');
      }
      if (onProgress) onProgress(100, 'Tải video hoàn tất!');
      return singleJson;
    }

    var startRes = await fetch('/api/cms/video/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: file.name || 'video.mp4',
        contentType: contentType,
        size: file.size,
      }),
    });
    var startJson = await startRes.json();
    if (!startRes.ok || !startJson.ok) {
      throw new Error(startJson.error || 'Không khởi tạo được tải nhiều phần');
    }

    var key = startJson.key;
    var uploadId = startJson.uploadId;
    var totalParts = Math.ceil(file.size / CHUNK_SIZE);
    var parts = [];

    try {
      for (var p = 0; p < totalParts; p++) {
        var start = p * CHUNK_SIZE;
        var end = Math.min(start + CHUNK_SIZE, file.size);
        var chunk = file.slice(start, end);
        var partNumber = p + 1;
        var pct = Math.round((p / totalParts) * 95);
        if (onProgress) {
          onProgress(pct, 'Đang tải phần ' + partNumber + '/' + totalParts + ' (' + pct + '%)...');
        }
        var partUrl = '/api/cms/video/part?key=' + encodeURIComponent(key)
          + '&uploadId=' + encodeURIComponent(uploadId)
          + '&partNumber=' + partNumber;
        var partRes = await fetch(partUrl, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/octet-stream' },
          body: chunk,
        });
        var partJson = await partRes.json();
        if (!partRes.ok || !partJson.ok) {
          throw new Error(partJson.error || ('Lỗi tải phần ' + partNumber));
        }
        parts.push({ partNumber: partJson.partNumber, etag: partJson.etag });
      }

      if (onProgress) onProgress(97, 'Đang ghép video trên Cloudflare R2...');
      var compRes = await fetch('/api/cms/video/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: key, uploadId: uploadId, parts: parts }),
      });
      var compJson = await compRes.json();
      if (!compRes.ok || !compJson.ok) {
        throw new Error(compJson.error || 'Không hoàn tất được tải video');
      }
      if (onProgress) onProgress(100, 'Tải video hoàn tất!');
      return compJson;
    } catch (err) {
      fetch('/api/cms/video/abort', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: key, uploadId: uploadId }),
      }).catch(function () {});
      throw err;
    }
  }

  // ── Unified Project List Builders ──
  function getProjectGroups() {
    var p = state.content.projects || {};
    p.uploadedVideos = Array.isArray(p.uploadedVideos) ? p.uploadedVideos : [];
    p.r2Meta = p.r2Meta && typeof p.r2Meta === 'object' ? p.r2Meta : {};
    p.externalProjects = Array.isArray(p.externalProjects) ? p.externalProjects : [];
    state.content.projects = p;

    var entries = [];
    p.uploadedVideos.forEach(function (item, idx) {
      entries.push({ kind: 'up', idx: idx, openKey: 'up:' + idx, item: item });
    });
    state.r2Manifest.forEach(function (entry) {
      var meta = p.r2Meta[entry.key] || {};
      entries.push({ kind: 'r2', r2Key: entry.key, manifestEntry: entry, openKey: 'r2:' + entry.key, item: meta });
    });
    p.externalProjects.forEach(function (item, idx) {
      entries.push({ kind: 'ext', idx: idx, openKey: 'ext:' + idx, item: item });
    });
    return entries;
  }

  function matchesFilter(entry) {
    if (state.projFilter === 'all') return true;
    if (state.projFilter === 'r2') return entry.kind === 'up' || entry.kind === 'r2';
    if (state.projFilter === 'youtube') return entry.kind === 'ext' && (entry.item.mediaType || 'youtube') === 'youtube';
    if (state.projFilter === 'gdrive') return entry.kind === 'ext' && entry.item.mediaType === 'gdrive';
    return true;
  }

  function renderUnifiedProjectsList() {
    var wrap = el('unifiedProjectsList');
    if (!wrap) return;
    wrap.innerHTML = '';

    var entries = getProjectGroups().filter(matchesFilter);
    if (entries.length === 0) {
      wrap.innerHTML = '<div class="admin-card"><p class="muted">Không có dự án nào trong nhóm này. Bấm <strong>"+ Thêm dự án mới"</strong> ở góc phải để thêm.</p></div>';
      return;
    }

    var upLen = state.content.projects.uploadedVideos.length;
    var extLen = state.content.projects.externalProjects.length;

    entries.forEach(function (entry) {
      var isOpen = state.openKey === entry.openKey;
      var item = entry.item;
      var mEntry = entry.manifestEntry || {};
      var isR2 = entry.kind === 'r2';
      var isUp = entry.kind === 'up';
      var isExt = entry.kind === 'ext';
      var mediaType = isExt ? (item.mediaType || 'youtube') : 'video';

      var displayName = item.name || mEntry.name || entry.r2Key || 'Dự án mới';
      var displayTag = item.tag || mEntry.tag || (mediaType === 'gdrive' ? 'VIDEO' : 'MUSIC');
      var cats = Array.isArray(item.categories) ? item.categories : ['post-production'];
      var isHidden = item.hidden === true;
      var ytId = mediaType === 'youtube' ? (item.youtubeId || extractYouTubeId(item.url)) : '';
      var driveId = mediaType === 'gdrive' ? (item.driveId || extractDriveFileId(item.url)) : '';
      var thumb = isExt ? normalizePosterPreview(item.poster, mediaType, ytId, driveId) : '';

      var sourceBadge = isUp
        ? '<span class="badge badge-r2">R2 UPLOAD</span>'
        : (isR2
            ? '<span class="badge badge-r2">R2</span>'
            : (mediaType === 'gdrive'
                ? '<span class="badge badge-drive">DRIVE</span>'
                : '<span class="badge badge-yt">YOUTUBE</span>'));

      var catBadges = (cats.indexOf('production') !== -1 ? '<span class="badge">PRO</span>' : '')
        + (cats.indexOf('post-production') !== -1 ? '<span class="badge">POST</span>' : '');

      var canMove = (isUp && upLen > 1) || (isExt && extLen > 1);
      var idx = entry.idx;
      var len = isUp ? upLen : extLen;

      var card = document.createElement('div');
      card.className = 'acc-item' + (isOpen ? ' is-open' : '') + (isHidden ? ' is-hidden' : '');
      card.dataset.openKey = entry.openKey;

      var thumbHtml = thumb
        ? '<img class="acc-thumb" src="' + escAttr(thumb) + '" alt="" loading="lazy" />'
        : '<div class="acc-thumb">' + (isUp ? 'MP4' : (isR2 ? 'R2' : (mediaType === 'gdrive' ? 'DRIVE' : 'YT'))) + '</div>';

      var actionsHtml = ''
        + (canMove && idx > 0 ? '<button type="button" class="btn btn-ghost btn-sm" data-act="up" title="Lên">↑</button>' : '')
        + (canMove && idx < len - 1 ? '<button type="button" class="btn btn-ghost btn-sm" data-act="down" title="Xuống">↓</button>' : '')
        + '<button type="button" class="btn btn-ghost btn-sm" data-act="toggle-hide">' + (isHidden ? 'Hiện' : 'Ẩn') + '</button>'
        + '<button type="button" class="btn ' + (isOpen ? 'btn-primary' : 'btn-ghost') + ' btn-sm" data-act="toggle-open">' + (isOpen ? 'Đóng' : 'Sửa') + '</button>'
        + (!isR2 ? '<button type="button" class="btn btn-danger btn-sm" data-act="delete">Xóa</button>' : '');

      card.innerHTML = ''
        + '<div class="acc-row">'
        +   thumbHtml
        +   '<div class="acc-info">'
        +     '<div class="acc-title" data-acc-title>' + escAttr(displayName) + '</div>'
        +     '<div class="acc-meta">'
        +       sourceBadge
        +       '<span class="badge">' + escAttr(displayTag) + '</span>'
        +       catBadges
        +       (isHidden ? '<span class="badge badge-hidden">Đang ẩn</span>' : '')
        +     '</div>'
        +   '</div>'
        +   '<div class="acc-actions">' + actionsHtml + '</div>'
        + '</div>'
        + (isOpen ? buildAccordionBodyHtml(entry, displayName, displayTag, cats, mediaType, thumb, driveId, ytId) : '');

      wrap.appendChild(card);
      bindAccordionItemEvents(card, entry);
    });
  }

  function buildAccordionBodyHtml(entry, displayName, displayTag, cats, mediaType, thumb, driveId, ytId) {
    var item = entry.item;
    var isUp = entry.kind === 'up';
    var isExt = entry.kind === 'ext';
    var isR2 = entry.kind === 'r2';

    var sourceEditor = '';
    if (isUp) {
      sourceEditor = ''
        + '<div class="upload-row" style="margin-bottom:10px;">'
        +   '<label class="btn btn-primary btn-sm" style="cursor:pointer;">Chọn file video (MP4 / WebM / MOV)<input type="file" accept="video/mp4,video/webm,video/quicktime" hidden data-act="upload-video" /></label>'
        +   '<span class="muted" data-up-file-label>' + (item.url ? 'Đã gắn video Cloudflare R2' : 'Chưa tải file video') + '</span>'
        + '</div>'
        + '<div class="upload-progress-wrap" data-up-progress-wrap hidden>'
        +   '<div class="upload-progress-bar"><div class="upload-progress-fill" data-up-progress-fill></div></div>'
        +   '<p class="upload-progress-text" data-up-progress-text></p>'
        + '</div>'
        + (item.url ? '<div style="margin:8px 0 12px;"><video class="video-preview" src="' + escAttr(item.url) + '" muted playsinline controls preload="metadata"></video></div>' : '');
    } else if (isExt && mediaType === 'gdrive') {
      sourceEditor = ''
        + '<label class="field" style="margin-bottom:8px;"><span>Link Google Drive video</span><input type="text" data-field="url" value="' + escAttr(item.url || '') + '" placeholder="https://drive.google.com/file/d/.../view" /></label>'
        + '<div class="drive-detect-box' + (driveId ? '' : ' is-invalid') + '" data-drive-status>'
        +   (driveId
              ? '<img src="' + escAttr(driveThumbUrl(driveId)) + '" alt="" /><span>✓ Đã nhận diện Google Drive ID: <strong>' + escAttr(driveId) + '</strong></span>'
              : '<span>Chưa nhận diện được ID Google Drive — hãy dán link dạng drive.google.com/file/d/...</span>')
        + '</div>'
        + '<p class="drive-tip" style="margin-bottom:10px;">Đảm bảo quyền chia sẻ trên Drive là <strong>"Bất kỳ ai có đường liên kết đều có thể xem"</strong>.</p>';
    } else if (isExt && mediaType === 'youtube') {
      sourceEditor = ''
        + '<label class="field" style="margin-bottom:8px;"><span>Link YouTube (hoặc Video ID)</span><input type="text" data-field="url" value="' + escAttr(item.url || '') + '" placeholder="https://www.youtube.com/watch?v=..." /></label>'
        + (ytId ? '<p class="muted" style="margin-bottom:10px;">✓ YouTube Video ID: <strong>' + escAttr(ytId) + '</strong></p>' : '');
    }

    var posterSection = isExt
      ? '<div class="grid-2" style="margin-top:12px;">'
        +   '<label class="field"><span>Ảnh Poster URL (hoặc link ảnh Google Drive)</span><input type="text" data-field="poster" value="' + escAttr(item.poster || '') + '" placeholder="Để trống để tự lấy thumbnail từ YouTube / Drive" /></label>'
        +   '<div class="field"><span>Xem trước &amp; Tải ảnh lên R2</span><div class="upload-row">'
        +     (thumb ? '<img class="poster-preview" src="' + escAttr(thumb) + '" alt="" />' : '')
        +     '<label class="btn btn-ghost btn-sm" style="cursor:pointer;">Tải ảnh lên R2<input type="file" accept="image/webp,image/jpeg,image/png" hidden data-act="upload-poster" /></label>'
        +   '</div></div>'
        + '</div>'
      : '';

    return ''
      + '<div class="acc-body">'
      +   sourceEditor
      +   '<div class="grid-2">'
      +     '<label class="field"><span>Tên dự án</span><input type="text" data-field="name" value="' + escAttr(displayName) + '" /></label>'
      +     '<label class="field"><span>Tag ngắn (EVENT, MUSIC, SHORT...)</span><input type="text" data-field="tag" value="' + escAttr(displayTag) + '" /></label>'
      +   '</div>'
      +   '<div class="chip-checks">'
      +     '<label><input type="checkbox" data-cat="production" ' + (cats.indexOf('production') !== -1 ? 'checked' : '') + ' /> Sản xuất (PRO)</label>'
      +     '<label><input type="checkbox" data-cat="post-production" ' + (cats.indexOf('post-production') !== -1 ? 'checked' : '') + ' /> Hậu kỳ (POST)</label>'
      +     (isR2 ? '<span class="muted" style="margin-left:auto;font-size:12px;">File: ' + escAttr(entry.r2Key) + '</span>' : '')
      +   '</div>'
      +   '<div class="grid-2" style="margin-top:8px;">'
      +     '<label class="field"><span>Vai trò (VI)</span><input type="text" data-field="role_vi" value="' + escAttr(item.role_vi || '') + '" /></label>'
      +     '<label class="field"><span>Vai trò (EN)</span><input type="text" data-field="role" value="' + escAttr(item.role || '') + '" /></label>'
      +   '</div>'
      +   posterSection
      +   '<details class="adv-details">'
      +     '<summary>Thông tin chi tiết thêm (Khách hàng, Thiết bị, Bàn giao...)</summary>'
      +     '<div class="grid-2">'
      +       '<label class="field"><span>Khách hàng (Client)</span><input type="text" data-field="client" value="' + escAttr(item.client || '') + '" /></label>'
      +       '<label class="field"><span>Đối tác / Studio</span><input type="text" data-field="partner" value="' + escAttr(item.partner || '') + '" /></label>'
      +       '<label class="field"><span>Thời gian (VI)</span><input type="text" data-field="date_vi" value="' + escAttr(item.date_vi || '') + '" /></label>'
      +       '<label class="field"><span>Thời gian (EN)</span><input type="text" data-field="date" value="' + escAttr(item.date || '') + '" /></label>'
      +       '<label class="field"><span>Thiết bị (Camera &amp; Rig)</span><input type="text" data-field="gear" value="' + escAttr(item.gear || '') + '" /></label>'
      +       (isExt ? '<label class="field"><span>Link Behance (tùy chọn)</span><input type="text" data-field="behanceUrl" value="' + escAttr(item.behanceUrl || '') + '" /></label>' : '<label class="field"><span>Video URL</span><input type="text" data-field="url" value="' + escAttr(item.url || '') + '" ' + (isR2 ? 'disabled' : '') + ' /></label>')
      +       '<label class="field"><span>Bàn giao (VI)</span><input type="text" data-field="deliverables_vi" value="' + escAttr(item.deliverables_vi || '') + '" /></label>'
      +       '<label class="field"><span>Bàn giao (EN)</span><input type="text" data-field="deliverables" value="' + escAttr(item.deliverables || '') + '" /></label>'
      +       '<label class="field"><span>Màu / Quy trình (VI)</span><input type="text" data-field="colorWorkflow_vi" value="' + escAttr(item.colorWorkflow_vi || '') + '" /></label>'
      +       '<label class="field"><span>Màu / Quy trình (EN)</span><input type="text" data-field="colorWorkflow" value="' + escAttr(item.colorWorkflow || '') + '" /></label>'
      +     '</div>'
      +   '</details>'
      + '</div>';
  }

  function mutateEntry(entry, fn) {
    if (entry.kind === 'r2') {
      state.content.projects.r2Meta[entry.r2Key] = state.content.projects.r2Meta[entry.r2Key] || {};
      fn(state.content.projects.r2Meta[entry.r2Key]);
    } else if (entry.kind === 'up') {
      fn(state.content.projects.uploadedVideos[entry.idx]);
    } else {
      fn(state.content.projects.externalProjects[entry.idx]);
    }
    setDirty(true);
  }

  function bindAccordionItemEvents(card, entry) {
    card.querySelectorAll('[data-act]').forEach(function (ctrl) {
      var act = ctrl.getAttribute('data-act');
      if (act === 'toggle-open') {
        ctrl.addEventListener('click', function () {
          state.openKey = (state.openKey === entry.openKey) ? null : entry.openKey;
          renderUnifiedProjectsList();
        });
      } else if (act === 'toggle-hide') {
        ctrl.addEventListener('click', function () {
          mutateEntry(entry, function (obj) { obj.hidden = !(obj.hidden === true); });
          renderUnifiedProjectsList();
        });
      } else if (act === 'delete') {
        ctrl.addEventListener('click', function () {
          if (!window.confirm('Xóa dự án này khỏi danh sách?')) return;
          if (entry.kind === 'up') {
            state.content.projects.uploadedVideos.splice(entry.idx, 1);
          } else {
            state.content.projects.externalProjects.splice(entry.idx, 1);
          }
          if (state.openKey === entry.openKey) state.openKey = null;
          setDirty(true);
          renderUnifiedProjectsList();
        });
      } else if (act === 'up' || act === 'down') {
        ctrl.addEventListener('click', function () {
          var arr = entry.kind === 'up' ? state.content.projects.uploadedVideos : state.content.projects.externalProjects;
          var i = entry.idx;
          var j = act === 'up' ? i - 1 : i + 1;
          if (j < 0 || j >= arr.length) return;
          var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
          state.openKey = entry.kind + ':' + j;
          setDirty(true);
          renderUnifiedProjectsList();
        });
      } else if (act === 'upload-poster') {
        ctrl.addEventListener('change', function () {
          var file = ctrl.files && ctrl.files[0];
          if (!file) return;
          var fd = new FormData();
          fd.append('file', file);
          showStatus('Đang tải ảnh poster lên Cloudflare R2...', false);
          fetch('/api/cms/upload', { method: 'POST', body: fd })
            .then(function (r) { return r.json(); })
            .then(function (res) {
              if (!res.ok) throw new Error(res.error || 'Upload failed');
              mutateEntry(entry, function (obj) { obj.poster = res.url; });
              renderUnifiedProjectsList();
              showStatus('Đã tải ảnh poster lên R2! Hãy bấm "Lưu & Cập nhật web".', false);
            })
            .catch(function (err) {
              showStatus('Lỗi tải ảnh: ' + err.message, true);
            });
        });
      } else if (act === 'upload-video') {
        ctrl.addEventListener('change', async function () {
          var file = ctrl.files && ctrl.files[0];
          if (!file) return;
          var pWrap = card.querySelector('[data-up-progress-wrap]');
          var pFill = card.querySelector('[data-up-progress-fill]');
          var pText = card.querySelector('[data-up-progress-text]');
          var fLabel = card.querySelector('[data-up-file-label]');
          if (pWrap) pWrap.hidden = false;
          if (fLabel) fLabel.textContent = file.name + ' (' + (file.size / (1024 * 1024)).toFixed(1) + ' MB)';
          try {
            var uploaded = await uploadVideoToR2(file, function (pct, msg) {
              if (pFill) pFill.style.width = pct + '%';
              if (pText) pText.textContent = msg;
            });
            mutateEntry(entry, function (obj) {
              obj.url = uploaded.url;
              obj.key = uploaded.key;
              if (!obj.name || obj.name === 'Dự án Video mới') {
                obj.name = file.name.replace(/\.[^.]+$/, '');
              }
            });
            renderUnifiedProjectsList();
            showStatus('Đã tải video lên R2! Hãy bấm "Lưu & Cập nhật web" để hiện ngay trên web.', false);
          } catch (err) {
            if (pText) pText.textContent = 'Lỗi: ' + err.message;
            showStatus('Lỗi tải video: ' + err.message, true);
          }
        });
      }
    });

    card.querySelectorAll('[data-field]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var field = inp.getAttribute('data-field');
        var val = inp.value;
        mutateEntry(entry, function (obj) {
          obj[field] = val.trim() || null;
          if (field === 'url' && entry.kind === 'ext') {
            if (obj.mediaType === 'gdrive') {
              obj.driveId = extractDriveFileId(val) || null;
            } else {
              obj.youtubeId = extractYouTubeId(val) || null;
            }
          }
        });
        if (field === 'name') {
          var t = card.querySelector('[data-acc-title]');
          if (t) t.textContent = val.trim() || 'Dự án mới';
        }
        if (field === 'url' && entry.kind === 'ext' && entry.item.mediaType === 'gdrive') {
          var did = extractDriveFileId(val);
          var box = card.querySelector('[data-drive-status]');
          if (box) {
            box.className = 'drive-detect-box' + (did ? '' : ' is-invalid');
            box.innerHTML = did
              ? '<img src="' + escAttr(driveThumbUrl(did)) + '" alt="" /><span>✓ Đã nhận diện Google Drive ID: <strong>' + escAttr(did) + '</strong></span>'
              : '<span>Chưa nhận diện được ID Google Drive — hãy dán link dạng drive.google.com/file/d/...</span>';
          }
        }
      });
    });

    card.querySelectorAll('[data-cat]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        var cats = [];
        card.querySelectorAll('[data-cat]').forEach(function (c) {
          if (c.checked) cats.push(c.getAttribute('data-cat'));
        });
        mutateEntry(entry, function (obj) {
          obj.categories = cats.length ? cats : ['production'];
        });
      });
    });
  }

  // ── Non-Work Form Population & Collection ──
  function populateStaticTabs() {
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
    renderUnifiedProjectsList();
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
        + '<label class="field" data-lf="vi"><span>Kỹ năng ' + (idx + 1) + ' (VI)</span><input type="text" data-sb-vi="' + idx + '" value="' + escAttr(viBar.label) + '"/></label>'
        + '<label class="field" data-lf="en"><span>Kỹ năng ' + (idx + 1) + ' (EN)</span><input type="text" data-sb-en="' + idx + '" value="' + escAttr(bar.label) + '"/></label>'
        + '<label class="field"><span>Độ dài (%)</span><input type="number" min="10" max="100" data-sb-lvl="' + idx + '" value="' + (parseInt(bar.level, 10) || 80) + '"/></label>';
      wrap.appendChild(row);
    });
  }

  function collectStaticTabsIntoState() {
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
  }

  // ── UI Bindings ──
  function bindTabsAndModes() {
    document.body.setAttribute('data-lang-mode', 'vi');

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

    document.querySelectorAll('[data-lang-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-lang-mode');
        document.body.setAttribute('data-lang-mode', mode);
        document.querySelectorAll('[data-lang-mode]').forEach(function (b) {
          b.classList.toggle('is-active', b.getAttribute('data-lang-mode') === mode);
        });
      });
    });

    document.querySelectorAll('[data-proj-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.projFilter = btn.getAttribute('data-proj-filter');
        document.querySelectorAll('[data-proj-filter]').forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        renderUnifiedProjectsList();
      });
    });

    // Track edits on static tabs
    ['home', 'profile', 'contact'].forEach(function (tabName) {
      var panel = document.querySelector('[data-panel="' + tabName + '"]');
      if (panel) {
        panel.addEventListener('input', function () { setDirty(true); });
      }
    });
  }

  function bindNewProjectPanel() {
    var panel = el('newProjectPanel');
    var openBtn = el('openNewProjectBtn');
    var closeBtn = el('closeNewProjectBtn');
    var cancelBtn = el('cancelAddProjectBtn');
    var confirmBtn = el('confirmAddProjectBtn');
    var gUrl = el('newGdriveUrl');
    var gPrev = el('newGdrivePreview');
    var yUrl = el('newYoutubeUrl');
    var yPrev = el('newYoutubePreview');

    function setSource(src) {
      state.newSource = src;
      document.querySelectorAll('[data-new-source]').forEach(function (b) {
        b.classList.toggle('is-selected', b.getAttribute('data-new-source') === src);
      });
      document.querySelectorAll('[data-new-fields]').forEach(function (f) {
        f.hidden = f.getAttribute('data-new-fields') !== src;
      });
    }

    function openPanel() {
      panel.hidden = false;
      setSource('gdrive');
      el('newProjName').value = '';
      el('newProjTag').value = 'EVENT';
      el('newProjPro').checked = true;
      el('newProjPost').checked = false;
      gUrl.value = '';
      gPrev.hidden = true;
      yUrl.value = '';
      yPrev.hidden = true;
    }

    function closePanel() { panel.hidden = true; }

    openBtn.addEventListener('click', openPanel);
    closeBtn.addEventListener('click', closePanel);
    cancelBtn.addEventListener('click', closePanel);

    document.querySelectorAll('[data-new-source]').forEach(function (btn) {
      btn.addEventListener('click', function () { setSource(btn.getAttribute('data-new-source')); });
    });

    gUrl.addEventListener('input', function () {
      var id = extractDriveFileId(gUrl.value);
      if (!gUrl.value.trim()) { gPrev.hidden = true; return; }
      gPrev.hidden = false;
      if (id) {
        gPrev.className = 'drive-detect-box';
        gPrev.innerHTML = '<img src="' + escAttr(driveThumbUrl(id)) + '" alt="" /><span>✓ Đã nhận diện Drive ID: <strong>' + escAttr(id) + '</strong></span>';
      } else {
        gPrev.className = 'drive-detect-box is-invalid';
        gPrev.innerHTML = '<span>Link chưa đúng định dạng Google Drive. Ví dụ: https://drive.google.com/file/d/.../view</span>';
      }
    });

    yUrl.addEventListener('input', function () {
      var id = extractYouTubeId(yUrl.value);
      if (!yUrl.value.trim()) { yPrev.hidden = true; return; }
      yPrev.hidden = false;
      if (id) {
        yPrev.className = 'drive-detect-box';
        yPrev.innerHTML = '<img src="' + escAttr(ytThumbUrl(id)) + '" alt="" /><span>✓ Đã nhận diện YouTube ID: <strong>' + escAttr(id) + '</strong></span>';
      } else {
        yPrev.className = 'drive-detect-box is-invalid';
        yPrev.innerHTML = '<span>Link chưa đúng định dạng YouTube.</span>';
      }
    });

    confirmBtn.addEventListener('click', function () {
      var name = el('newProjName').value.trim();
      var tag = el('newProjTag').value.trim().toUpperCase() || 'EVENT';
      var cats = [];
      if (el('newProjPro').checked) cats.push('production');
      if (el('newProjPost').checked) cats.push('post-production');
      if (cats.length === 0) cats.push('production');

      if (!name) {
        showStatus('Vui lòng nhập Tên dự án trước khi thêm.', true);
        el('newProjName').focus();
        return;
      }

      if (state.newSource === 'gdrive') {
        var driveId = extractDriveFileId(gUrl.value);
        if (!driveId) {
          showStatus('Link Google Drive chưa hợp lệ. Hãy sao chép link chia sẻ dạng drive.google.com/file/d/...', true);
          gUrl.focus();
          return;
        }
        state.content.projects.externalProjects.unshift({
          id: 'gd-' + Date.now(),
          key: 'gd-' + Date.now(),
          mediaType: 'gdrive',
          driveId: driveId,
          url: 'https://drive.google.com/file/d/' + driveId + '/view',
          poster: driveThumbUrl(driveId),
          tag: tag,
          name: name,
          categories: cats,
          role: 'Event Videographer & Video Editor',
          role_vi: 'Quay phim & Dựng phim',
          date: '2026',
          date_vi: '2026',
          hidden: false,
        });
        state.openKey = 'ext:0';
        state.projFilter = 'all';
      } else if (state.newSource === 'youtube') {
        var ytId = extractYouTubeId(yUrl.value);
        if (!ytId) {
          showStatus('Link YouTube chưa hợp lệ.', true);
          yUrl.focus();
          return;
        }
        state.content.projects.externalProjects.unshift({
          id: 'yt-' + Date.now(),
          key: 'yt-' + Date.now(),
          mediaType: 'youtube',
          youtubeId: ytId,
          url: 'https://www.youtube.com/watch?v=' + ytId,
          poster: ytThumbUrl(ytId),
          tag: tag,
          name: name,
          categories: cats,
          role: 'Camera Operator',
          role_vi: 'Quay phim',
          date: '2026',
          date_vi: '2026',
          hidden: false,
        });
        state.openKey = 'ext:0';
        state.projFilter = 'all';
      } else {
        state.content.projects.uploadedVideos.unshift({
          id: 'up-' + Date.now(),
          key: 'up-' + Date.now(),
          mediaType: 'video',
          url: '',
          tag: tag,
          name: name,
          categories: cats,
          role: 'Event Videographer & Video Editor',
          role_vi: 'Quay phim & Dựng phim sự kiện',
          date: '2026',
          date_vi: '2026',
          hidden: false,
        });
        state.openKey = 'up:0';
        state.projFilter = 'all';
      }

      document.querySelectorAll('[data-proj-filter]').forEach(function (b) {
        b.classList.toggle('is-active', b.getAttribute('data-proj-filter') === 'all');
      });
      setDirty(true);
      closePanel();
      renderUnifiedProjectsList();
      showStatus('Đã thêm "' + name + '". Hoàn tất chỉnh sửa rồi bấm "Lưu & Cập nhật web" ở thanh dưới cùng.', false);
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
          setTimeout(function () { btn.textContent = prev; }, 1500);
        });
      });
    });
  }

  async function init() {
    bindTabsAndModes();
    bindNewProjectPanel();
    bindCopyButtons();
    showAuthErrorFromQuery();

    try {
      var defRes = await fetch('/admin/defaults.json', { cache: 'no-store' });
      if (defRes.ok) {
        var defPayload = await defRes.json();
        state.defaults = defPayload;
        state.r2Manifest = defPayload.r2Manifest || [];
      }
    } catch (e) {}

    var auth = { oauthConfigured: false, authenticated: false, adminEmail: 'phanducphat2310@gmail.com', callbackUrl: window.location.origin + '/auth/callback' };
    try {
      var authRes = await fetch('/api/auth/me', { cache: 'no-store' });
      if (authRes.ok) auth = await authRes.json();
    } catch (e) {}

    el('loadingView').hidden = true;
    el('allowedEmailHint').textContent = auth.adminEmail || 'phanducphat2310@gmail.com';
    el('originVal').textContent = window.location.origin;
    el('callbackVal').textContent = auth.callbackUrl || (window.location.origin + '/auth/callback');

    if (!auth.authenticated) {
      el('loginView').hidden = false;
      if (!auth.oauthConfigured) el('oauthSetupBox').hidden = false;
      return;
    }

    el('topbarActions').hidden = false;
    el('userEmail').textContent = (auth.user && auth.user.email) || auth.adminEmail;
    el('editorView').hidden = false;
    el('stickySaveBar').hidden = false;

    state.content = clone(state.defaults ? state.defaults.content : { profile: {}, about: {}, contact: {}, projects: { uploadedVideos: [], r2Meta: {}, externalProjects: [] } });
    state.content.projects = state.content.projects || { uploadedVideos: [], r2Meta: {}, externalProjects: [] };
    state.content.projects.uploadedVideos = Array.isArray(state.content.projects.uploadedVideos) ? state.content.projects.uploadedVideos : [];

    try {
      var cmsRes = await fetch('/api/cms/content', { cache: 'no-store' });
      if (cmsRes.ok) {
        var cmsPayload = await cmsRes.json();
        if (cmsPayload.content) mergeDeep(state.content, cmsPayload.content);
        if (cmsPayload.updatedAt) {
          el('lastSavedMeta').textContent = 'Lưu lần cuối: ' + new Date(cmsPayload.updatedAt).toLocaleString('vi-VN');
        }
      }
    } catch (e) {}

    populateStaticTabs();
    setDirty(false);

    el('saveBtn').addEventListener('click', async function () {
      collectStaticTabsIntoState();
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
        setDirty(false);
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
        state.openKey = null;
        populateStaticTabs();
        setDirty(false);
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
