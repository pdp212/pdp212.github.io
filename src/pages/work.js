/**
 * src/pages/work.js — WORK Cinema / Screening Room View
 *
 * Implements the Dark Cinema / Screening Room UI/UX specification:
 * - Role-based filtering: ALL · PRODUCTION · POST-PRODUCTION
 * - Continuous moving vertical video & production showcase wall (3-set infinite loop)
 * - R2 streaming video previews + YouTube-backed production posters with on-demand embed
 * - Minimalist film archive labels: TAG + role chips (top-left) & NAME + role (bottom-right)
 * - Fullscreen Screening Mode with R2 audio control, YouTube embed + switcher, and Credits/BTS drawer
 */

(function () {
  'use strict';

  var WORK_AUTO_SCROLL_SPEED = 0.35; // px / frame (normalized 60fps)
  var WORK_SCROLL_RESUME_DELAY = 2000; // ms of inactivity before auto-scroll resumes

  // State Management
  var isWorkPageActive = false;
  var isFullscreenOpen = false;
  var isUserInteracting = false;
  var userInteractionTimer = null;
  var entranceSettleTimer = null;
  var animFrameId = null;
  var lastFrameTime = performance.now();
  var currentScrollY = 0;
  var savedScrollY = 0;
  var lastActiveScreenEl = null;
  var activeFilter = 'all'; // 'all' | 'production' | 'post-production'

  // DOM references for Fullscreen
  var fsOverlay = null;
  var fsVideo = null;
  var fsEmbed = null;
  var fsBackBtn = null;
  var fsMuteBtn = null;
  var fsInfoBtn = null;
  var fsDrawer = null;

  function esc(val) {
    return typeof escapeHtml === 'function' ? escapeHtml(String(val || '')) : String(val || '');
  }

  function urlSafe(val) {
    return typeof safeUrl === 'function' ? safeUrl(val) : val;
  }

  function tr(key, fallback) {
    return (window.I18n && typeof window.I18n.t === 'function')
      ? window.I18n.t(key, fallback)
      : (fallback !== undefined ? fallback : key);
  }

  function pickField(item, field, fallback) {
    return (window.I18n && typeof window.I18n.pick === 'function')
      ? window.I18n.pick(item, field, fallback)
      : ((item && item[field] !== undefined && item[field] !== null) ? item[field] : (fallback !== undefined ? fallback : ''));
  }

  var lastFullscreenItem = null;

  function syncMuteButton() {
    if (!fsMuteBtn || !fsVideo) return;
    var isMuted = !!fsVideo.muted;
    fsMuteBtn.textContent = isMuted ? tr('work.soundOff', 'SOUND: OFF') : tr('work.soundOn', 'SOUND: ON');
    fsMuteBtn.setAttribute('aria-pressed', isMuted ? 'true' : 'false');
    fsMuteBtn.setAttribute('aria-label', isMuted ? 'Unmute screening audio' : 'Mute screening audio');
  }

  function getWorkVideos() {
    if (window.WorkData && typeof window.WorkData.getVideos === 'function') {
      var dataVideos = window.WorkData.getVideos();
      if (dataVideos && dataVideos.length > 0) return dataVideos;
    }
    if (window.WORK_VIDEOS && window.WORK_VIDEOS.length > 0) {
      return window.WORK_VIDEOS;
    }
    if (window.WORK_MOCK_VIDEOS && window.WORK_MOCK_VIDEOS.length > 0) {
      return window.WORK_MOCK_VIDEOS;
    }
    return [
      {
        id: 'work-master',
        key: 'WED_PHUNGTUONG.wed.mp4',
        tag: 'WED',
        name: 'Phung & Tuong',
        mediaType: 'video',
        categories: ['post-production'],
        role: 'Post-Production',
        url: 'https://pub-2cc56f19f7ba4dae92294d5baaa8cfc6.r2.dev/WED_PHUNGTUONG.wed.mp4',
      },
    ];
  }

  function matchesFilter(item, filter) {
    if (!item || filter === 'all') return true;
    return Array.isArray(item.categories) && item.categories.indexOf(filter) !== -1;
  }

  function countByCategory(items, filter) {
    if (filter === 'all') return items.length;
    var count = 0;
    for (var i = 0; i < items.length; i++) {
      if (matchesFilter(items[i], filter)) count += 1;
    }
    return count;
  }

  function formatCategoryChips(categories) {
    if (!Array.isArray(categories) || categories.length === 0) return '';
    return categories.map(function (cat) {
      var label = cat === 'production' ? 'PRO' : 'POST';
      var cls = cat === 'production' ? 'is-pro' : 'is-post';
      return '<span class="cinema-role-chip ' + cls + '">' + label + '</span>';
    }).join('');
  }

  function findProjectItem(screenEl) {
    if (!screenEl) return null;
    var pid = screenEl.getAttribute('data-project-id');
    if (pid && window.WorkData && typeof window.WorkData.getById === 'function') {
      var found = window.WorkData.getById(pid);
      if (found) return found;
    }
    var url = screenEl.getAttribute('data-url');
    var all = getWorkVideos();
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === pid || all[i].url === url) return all[i];
    }
    return {
      id: pid || 'work-item',
      mediaType: screenEl.getAttribute('data-media-type') || 'video',
      url: url,
      tag: screenEl.getAttribute('data-tag') || 'FILM',
      name: screenEl.getAttribute('data-name') || 'UNTITLED',
      role: screenEl.getAttribute('data-role') || '',
    };
  }

  // ── Render Cinema Screening Room ──
  function renderWorkPage(options) {
    var container = el('page-work');
    if (!container) return;

    var deferObserver = !!(options && options.deferObserver);

    if (window.WorkData && window.WorkData.getStatus() === 'loading' && !window.WorkData.getVideos()) {
      window.WorkData.ready().then(function () {
        if (isWorkPageActive && !isFullscreenOpen) {
          onEnterWork();
        }
      });
      return;
    }

    var allItems = getWorkVideos();
    if (!allItems || allItems.length === 0) return;

    var filteredItems = allItems.filter(function (item) {
      return matchesFilter(item, activeFilter);
    });
    if (filteredItems.length === 0) {
      activeFilter = 'all';
      filteredItems = allItems;
    }

    // Role counts omitted from UI per minimal header-matched filter bar design

    // 1 Base set contains at least 6 screens
    var baseSet = [];
    while (baseSet.length < 6) {
      baseSet = baseSet.concat(filteredItems);
    }

    // 3-Set Infinite Reel Architecture
    var reelItems = baseSet.concat(baseSet, baseSet);

    var screensHtml = '';
    reelItems.forEach(function (item, index) {
      var displayTag = item.tag || 'FILM';
      var displayName = item.name || 'UNTITLED';
      var displayRole = pickField(item, 'role', '');
      var safeTag = esc(displayTag);
      var safeName = esc(displayName);
      var safeRole = esc(displayRole);
      var safeItemId = esc(item.id || ('work-' + index));
      var mediaType = item.mediaType || 'video';
      var safeVideoUrl = urlSafe(item.url);
      var safePoster = item.poster ? urlSafe(item.poster) : '';
      var screenId = 'cinema-screen-' + index;
      var roleChips = formatCategoryChips(item.categories);

      var isEmbed = mediaType === 'youtube' || mediaType === 'gdrive';
      var mediaHtml = isEmbed
        ? '<img class="cinema-screen-poster" src="' + safePoster + '" alt="' + safeName + '" loading="lazy" width="1200" height="675" />'
        : '<video class="cinema-screen-video" data-src="' + safeVideoUrl + '" loading="lazy" width="1920" height="1080" loop muted playsinline webkit-playsinline preload="none"></video>';

      var sourceBadge = mediaType === 'youtube'
        ? '<span class="cinema-source-badge">' + esc(tr('work.youtubeBadge', 'YOUTUBE EMBED ↗')) + '</span>'
        : (mediaType === 'gdrive'
            ? '<span class="cinema-source-badge">' + esc(tr('work.gdriveBadge', 'GOOGLE DRIVE ↗')) + '</span>'
            : '');

      screensHtml += ''
        + '<article class="cinema-screen work-cinema-screen" id="' + screenId + '" data-index="' + index + '" data-project-id="' + safeItemId + '" data-media-type="' + esc(mediaType) + '" data-url="' + safeVideoUrl + '" data-tag="' + safeTag + '" data-name="' + safeName + '" data-role="' + safeRole + '" tabindex="0" role="button" aria-label="Screening: ' + safeTag + ' — ' + safeName + '. Click to inspect or play">'
        +   '<div class="cinema-screen-media">'
        +     mediaHtml
        +     '<div class="cinema-film-grain" aria-hidden="true"></div>'
        +     '<div class="cinema-screen-curtain" aria-hidden="true"></div>'
        +   '</div>'
        +   '<div class="cinema-screen-meta">'
        +     '<div class="cinema-meta-top">'
        +       '<span class="cinema-meta-tag">' + safeTag + '</span>'
        +       '<span class="cinema-role-chips">' + roleChips + '</span>'
        +       sourceBadge
        +     '</div>'
        +     '<div class="cinema-meta-bottom">'
        +       '<span class="cinema-meta-name">' + safeName + '</span>'
        +       (safeRole ? '<span class="cinema-meta-role">' + safeRole + '</span>' : '')
        +     '</div>'
        +   '</div>'
        + '</article>';
    });

    var filterBarHtml = ''
      + '<div class="work-filter-bar" role="group" aria-label="Filter projects by role">'
      +   '<button type="button" class="work-filter-btn' + (activeFilter === 'all' ? ' is-active' : '') + '" data-work-filter="all" aria-pressed="' + (activeFilter === 'all') + '">' + esc(tr('work.filterAll', 'ALL')) + '</button>'
      +   '<button type="button" class="work-filter-btn' + (activeFilter === 'production' ? ' is-active' : '') + '" data-work-filter="production" aria-pressed="' + (activeFilter === 'production') + '">' + esc(tr('work.filterProduction', 'PRODUCTION')) + '</button>'
      +   '<button type="button" class="work-filter-btn' + (activeFilter === 'post-production' ? ' is-active' : '') + '" data-work-filter="post-production" aria-pressed="' + (activeFilter === 'post-production') + '">' + esc(tr('work.filterPost', 'POST-PRODUCTION')) + '</button>'
      + '</div>';

    container.innerHTML = ''
      + '<section class="work-cinema-room" id="workCinemaRoom" aria-label="Dark Cinema Screening Room">'
      +   '<div class="cinema-micro-annotation">'
      +     '<span class="cinema-anno-left">' + esc(tr('work.archiveLabel', '[ PDP ARCHIVE ]')) + '</span>'
      +     filterBarHtml
      +     '<span class="cinema-anno-right" aria-hidden="true"><span class="cinema-anno-dot"></span> ' + esc(tr('work.reelLabel', 'CONTINUOUS REEL').replace(/^■\s*/, '')) + '</span>'
      +   '</div>'
      +   '<div class="cinema-screen-reel" id="cinemaScreenReel" role="feed" aria-label="Continuous video screening reel">'
      +     screensHtml
      +   '</div>'
      + '</section>';

    fsOverlay = el('cinemaFullscreenOverlay');
    fsVideo = el('cinemaFullscreenVideo');
    fsEmbed = el('cinemaFullscreenEmbed');
    fsBackBtn = el('cinemaBackBtn');
    fsMuteBtn = el('cinemaMuteBtn');
    fsInfoBtn = el('cinemaInfoBtn');
    fsDrawer = el('cinemaCreditsDrawer');

    initCinemaEventListeners();

    if (isWorkPageActive && !deferObserver) {
      ensureSet1Position();
      initScreenVideoObserver();
    }
  }

  // ── Two-Tier Intersection Observer for Lazy Cinema Reel Videos ──
  var loadObserver = null;
  var playObserver = null;

  function attachVideoSrc(video) {
    if (!video) return;
    if (!video.getAttribute('src') && video.dataset && video.dataset.src) {
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      video.autoplay = true;
      video.preload = 'metadata';
      video.src = video.dataset.src;
    }
  }

  function detachVideoSrc(video) {
    if (!video) return;
    video.autoplay = false;
    video.dataset.wantPlay = '0';
    video.pause();
    if (video.getAttribute('src')) {
      video.removeAttribute('src');
      video.load();
    }
  }

  function safePlayVideo(video) {
    if (!video) return;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.dataset.wantPlay = '1';

    var attemptPlay = function () {
      if (!isWorkPageActive || video.dataset.wantPlay !== '1') return;
      var playPromise = video.play();
      if (playPromise !== undefined) {
        playPromise.catch(function () {});
      }
    };

    attemptPlay();
    if (video.readyState < 2 && !video.dataset.canplayBound) {
      video.dataset.canplayBound = '1';
      video.addEventListener('canplay', function onCanPlay() {
        delete video.dataset.canplayBound;
        if (isWorkPageActive && video.dataset.wantPlay === '1' && video.paused) {
          attemptPlay();
        }
      }, { once: true });
    }
  }

  function disconnectVideoObservers() {
    if (loadObserver) {
      loadObserver.disconnect();
      loadObserver = null;
    }
    if (playObserver) {
      playObserver.disconnect();
      playObserver = null;
    }
  }

  function initScreenVideoObserver() {
    if (typeof IntersectionObserver === 'undefined') return;

    disconnectVideoObservers();

    loadObserver = new IntersectionObserver(function (entries) {
      if (!isWorkPageActive) return;
      entries.forEach(function (entry) {
        var video = entry.target.querySelector('video');
        if (!video) return;

        if (entry.isIntersecting) {
          attachVideoSrc(video);
        } else {
          detachVideoSrc(video);
        }
      });
    }, {
      rootMargin: '600px 0px 600px 0px',
      threshold: 0.01,
    });

    playObserver = new IntersectionObserver(function (entries) {
      if (!isWorkPageActive) return;
      entries.forEach(function (entry) {
        var video = entry.target.querySelector('video');
        if (!video) return;

        if (entry.isIntersecting) {
          attachVideoSrc(video);
          if (!window.__forceReducedMotion) {
            safePlayVideo(video);
          }
        } else {
          video.dataset.wantPlay = '0';
          video.pause();
        }
      });
    }, {
      rootMargin: '100px 0px 100px 0px',
      threshold: 0.15,
    });

    var screens = document.querySelectorAll('.cinema-screen');
    screens.forEach(function (screen) {
      if (screen.querySelector('video')) {
        loadObserver.observe(screen);
        playObserver.observe(screen);
      }
    });
  }

  // ── Credits & Technical Drawer Helpers ──
  function setCreditsDrawerOpen(open) {
    if (!fsDrawer || !fsInfoBtn) return;
    fsDrawer.hidden = !open;
    fsInfoBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    fsInfoBtn.classList.toggle('is-active', open);
    if (fsOverlay) {
      fsOverlay.classList.toggle('credits-open', !!open);
    }
  }

  function renderCreditsDrawer(item) {
    if (!fsDrawer || !item) return;

    var catLabels = Array.isArray(item.categories)
      ? item.categories.map(function (c) {
          return c === 'production'
            ? tr('work.filterProduction', 'PRODUCTION')
            : tr('work.filterPost', 'POST-PRODUCTION');
        }).join(' · ')
      : '';

    var roleVal = pickField(item, 'role', '');
    var dateVal = pickField(item, 'date', '');
    var deliverablesVal = pickField(item, 'deliverables', '');
    var gearVal = pickField(item, 'gear', '');
    var colorVal = pickField(item, 'colorWorkflow', '');

    var rows = [];
    if (roleVal) rows.push({ label: tr('credits.role', 'ROLE'), value: roleVal });
    if (catLabels) rows.push({ label: tr('credits.discipline', 'DISCIPLINE'), value: catLabels });
    if (item.client) rows.push({ label: tr('credits.client', 'CLIENT'), value: item.client });
    if (item.partner) rows.push({ label: tr('credits.partner', 'PARTNER / STUDIO'), value: item.partner });
    if (dateVal) rows.push({ label: tr('credits.date', 'DATE'), value: dateVal });
    if (deliverablesVal) rows.push({ label: tr('credits.deliverables', 'DELIVERABLES'), value: deliverablesVal });
    if (gearVal) rows.push({ label: tr('credits.gear', 'CAMERA & RIG'), value: gearVal });
    if (colorVal) rows.push({ label: tr('credits.colorWorkflow', 'COLOR & POST'), value: colorVal });

    var rowsHtml = rows.map(function (r) {
      return ''
        + '<div class="credits-row">'
        +   '<dt>' + esc(r.label) + '</dt>'
        +   '<dd>' + esc(r.value) + '</dd>'
        + '</div>';
    }).join('');

    var btsHtml = '';
    if (Array.isArray(item.btsImages) && item.btsImages.length > 0) {
      btsHtml = ''
        + '<div class="credits-bts">'
        +   '<p class="credits-subhead">' + esc(tr('credits.bts', 'ON-SET DOCUMENTATION')) + '</p>'
        +   '<div class="credits-bts-grid">'
        +     item.btsImages.map(function (imgSrc) {
                return '<img src="' + urlSafe(imgSrc) + '" alt="On-set behind the scenes: ' + esc(item.name) + '" loading="lazy" />';
              }).join('')
        +   '</div>'
        + '</div>';
    }

    var linksHtml = '';
    if (item.behanceUrl || item.mediaType === 'youtube' || item.mediaType === 'gdrive') {
      linksHtml = '<div class="credits-links">';
      if (item.behanceUrl) {
        linksHtml += '<a href="' + urlSafe(item.behanceUrl) + '" target="_blank" rel="noopener noreferrer" class="credits-ext-link">' + esc(tr('credits.behance', 'View on Behance ↗')) + '</a>';
      }
      if (item.mediaType === 'youtube' && item.url) {
        linksHtml += '<a href="' + urlSafe(item.url) + '" target="_blank" rel="noopener noreferrer" class="credits-ext-link">' + esc(tr('credits.youtube', 'Watch on YouTube ↗')) + '</a>';
      }
      if (item.mediaType === 'gdrive' && item.url) {
        linksHtml += '<a href="' + urlSafe(item.url) + '" target="_blank" rel="noopener noreferrer" class="credits-ext-link">' + esc(tr('credits.gdrive', 'Watch on Google Drive ↗')) + '</a>';
      }
      linksHtml += '</div>';
    }

    fsDrawer.innerHTML = ''
      + '<div class="credits-header">'
      +   '<div class="credits-header-text">'
      +     '<span class="credits-tag">' + esc(item.tag || 'WORK') + '</span>'
      +     '<h3 class="credits-title">' + esc(item.name || '') + '</h3>'
      +   '</div>'
      +   '<button type="button" class="credits-close-btn" id="cinemaCreditsCloseBtn" aria-label="Close credits">×</button>'
      + '</div>'
      + '<dl class="credits-list">' + rowsHtml + '</dl>'
      + btsHtml
      + linksHtml;

    var closeCreditsBtn = el('cinemaCreditsCloseBtn');
    if (closeCreditsBtn) {
      closeCreditsBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        setCreditsDrawerOpen(false);
        if (fsInfoBtn) fsInfoBtn.focus();
      });
    }
  }

  function mountYouTubeEmbed(item, activeVideoId) {
    if (!fsEmbed || !item) return;
    var vidId = activeVideoId || item.youtubeId;
    if (!vidId) return;

    var tabsHtml = '';
    if (Array.isArray(item.extraVideos) && item.extraVideos.length > 1) {
      tabsHtml = '<div class="cinema-embed-tabs" role="group" aria-label="Select project video">'
        + item.extraVideos.map(function (entry) {
            var isCurrent = entry.youtubeId === vidId;
            return '<button type="button" class="cinema-embed-tab' + (isCurrent ? ' is-active' : '') + '" data-yt-id="' + esc(entry.youtubeId) + '" aria-pressed="' + isCurrent + '">' + esc(entry.label) + '</button>';
          }).join('')
        + '</div>';
    }

    var embedSrc = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(vidId) + '?autoplay=1&rel=0';
    fsEmbed.innerHTML = ''
      + tabsHtml
      + '<div class="cinema-embed-frame">'
      +   '<iframe src="' + embedSrc + '" title="' + esc(item.name) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>'
      + '</div>';

    if (tabsHtml) {
      fsEmbed.querySelectorAll('[data-yt-id]').forEach(function (tabBtn) {
        tabBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          var nextId = tabBtn.getAttribute('data-yt-id');
          if (nextId && nextId !== vidId) {
            mountYouTubeEmbed(item, nextId);
          }
        });
      });
    }
  }

  function mountGoogleDriveEmbed(item) {
    if (!fsEmbed || !item) return;
    var driveId = item.driveId;
    if (!driveId && window.WorkData && typeof window.WorkData.extractDriveFileId === 'function') {
      driveId = window.WorkData.extractDriveFileId(item.url);
    }
    if (!driveId) return;
    var embedSrc = 'https://drive.google.com/file/d/' + encodeURIComponent(driveId) + '/preview';
    fsEmbed.innerHTML = ''
      + '<div class="cinema-embed-frame">'
      +   '<iframe src="' + embedSrc + '" title="' + esc(item.name) + '" allow="autoplay; fullscreen" allowfullscreen></iframe>'
      + '</div>';
  }

  // ── Fullscreen Screening Actions ──
  function openFullscreenScreening(screenEl) {
    if (!screenEl || isFullscreenOpen) return;

    var item = findProjectItem(screenEl);
    if (!item) return;

    lastActiveScreenEl = screenEl;
    savedScrollY = window.scrollY;
    isFullscreenOpen = true;
    isUserInteracting = true;

    if (!fsOverlay || !fsVideo || !fsBackBtn || !fsMuteBtn || !fsEmbed || !fsInfoBtn || !fsDrawer) {
      fsOverlay = el('cinemaFullscreenOverlay');
      fsVideo = el('cinemaFullscreenVideo');
      fsEmbed = el('cinemaFullscreenEmbed');
      fsBackBtn = el('cinemaBackBtn');
      fsMuteBtn = el('cinemaMuteBtn');
      fsInfoBtn = el('cinemaInfoBtn');
      fsDrawer = el('cinemaCreditsDrawer');
    }

    if (!fsOverlay) return;

    lastFullscreenItem = item;
    renderCreditsDrawer(item);
    setCreditsDrawerOpen(false);

    if (item.mediaType === 'youtube' || item.mediaType === 'gdrive') {
      if (fsVideo) {
        fsVideo.pause();
        fsVideo.removeAttribute('src');
        fsVideo.load();
        fsVideo.hidden = true;
      }
      if (fsMuteBtn) fsMuteBtn.hidden = true;
      if (fsEmbed) {
        fsEmbed.hidden = false;
        if (item.mediaType === 'gdrive') {
          mountGoogleDriveEmbed(item);
        } else {
          mountYouTubeEmbed(item, item.youtubeId);
        }
      }
    } else {
      if (fsEmbed) {
        fsEmbed.hidden = true;
        fsEmbed.innerHTML = '';
      }
      if (fsMuteBtn) fsMuteBtn.hidden = false;
      if (fsVideo) {
        fsVideo.hidden = false;
        fsVideo.pause();
        fsVideo.currentTime = 0;
        fsVideo.src = item.url;
        fsVideo.load();

        fsVideo.currentTime = 0;
        fsVideo.muted = false;
        fsVideo.volume = 1;
        syncMuteButton();
        var playPromise = fsVideo.play();
        if (playPromise !== undefined) {
          playPromise.catch(function () {
            fsVideo.muted = true;
            syncMuteButton();
            fsVideo.play().catch(function () {});
          });
        }
      }
    }

    fsOverlay.classList.add('active');
    fsOverlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    setTimeout(function () {
      if (fsBackBtn) fsBackBtn.focus();
    }, 100);
  }

  function closeFullscreenScreening() {
    if (!isFullscreenOpen) return;

    if (fsVideo) {
      fsVideo.pause();
      fsVideo.removeAttribute('src');
      fsVideo.load();
      fsVideo.hidden = false;
    }

    if (fsEmbed) {
      fsEmbed.innerHTML = '';
      fsEmbed.hidden = true;
    }

    if (fsMuteBtn) fsMuteBtn.hidden = false;
    setCreditsDrawerOpen(false);

    if (fsOverlay) {
      fsOverlay.classList.remove('active');
      fsOverlay.setAttribute('aria-hidden', 'true');
    }

    document.body.style.overflow = '';
    isFullscreenOpen = false;

    window.scrollTo({
      top: savedScrollY,
      behavior: 'instant',
    });
    currentScrollY = savedScrollY;

    if (lastActiveScreenEl && typeof lastActiveScreenEl.focus === 'function') {
      try {
        lastActiveScreenEl.focus({ preventScroll: true });
      } catch (e) {
        lastActiveScreenEl.focus();
      }
    }

    isUserInteracting = false;
    lastFrameTime = performance.now();
    startAutoScrollLoop();
  }

  // ── 3-Set Infinite Reel Boundary Wrap Engine ──
  var isBoundaryShifting = false;

  function ensureSet1Position() {
    var reel = el('cinemaScreenReel');
    if (!reel) return;
    var totalH = reel.offsetHeight;
    if (totalH <= 0) return;
    var setH = totalH / 3;
    if (setH <= 0) return;
    if (window.scrollY < setH || window.scrollY >= setH * 2) {
      try {
        window.scrollTo({ top: setH, behavior: 'instant' });
      } catch (e) {
        window.scrollTo(0, setH);
      }
      currentScrollY = setH;
    }
  }

  function checkInfiniteScrollBoundary() {
    if (!isWorkPageActive || isFullscreenOpen || isBoundaryShifting) return;
    var reel = el('cinemaScreenReel');
    if (!reel) return;
    var totalH = reel.offsetHeight;
    if (totalH <= 0) return;
    var setH = totalH / 3;
    if (setH <= 0) return;

    var currentY = window.scrollY;

    if (currentY >= setH * 2) {
      isBoundaryShifting = true;
      var targetY = currentY - setH;
      try {
        window.scrollTo({ top: targetY, behavior: 'instant' });
      } catch (e) {
        window.scrollTo(0, targetY);
      }
      currentScrollY = targetY;
      requestAnimationFrame(function () {
        isBoundaryShifting = false;
      });
    } else if (currentY < setH) {
      isBoundaryShifting = true;
      var targetY2 = currentY + setH;
      try {
        window.scrollTo({ top: targetY2, behavior: 'instant' });
      } catch (e) {
        window.scrollTo(0, targetY2);
      }
      currentScrollY = targetY2;
      requestAnimationFrame(function () {
        isBoundaryShifting = false;
      });
    }
  }

  // ── Auto-Scroll Engine ──
  function handleUserInteraction() {
    if (!isWorkPageActive || isFullscreenOpen) return;

    isUserInteracting = true;
    currentScrollY = window.scrollY;

    if (userInteractionTimer) {
      clearTimeout(userInteractionTimer);
    }

    userInteractionTimer = setTimeout(function () {
      isUserInteracting = false;
      currentScrollY = window.scrollY;
      lastFrameTime = performance.now();
    }, WORK_SCROLL_RESUME_DELAY);
  }

  function startAutoScrollLoop() {
    if (animFrameId) {
      cancelAnimationFrame(animFrameId);
      animFrameId = null;
    }
    lastFrameTime = performance.now();
    currentScrollY = window.scrollY;

    function step(now) {
      var dt = (now - lastFrameTime) / (1000 / 60);
      lastFrameTime = now;

      if (dt > 3) dt = 3;

      if (isWorkPageActive && !isFullscreenOpen && !isUserInteracting && !window.__forceReducedMotion) {
        currentScrollY += WORK_AUTO_SCROLL_SPEED * dt;

        var reel = el('cinemaScreenReel');
        if (reel) {
          var totalH = reel.offsetHeight;
          var setH = totalH / 3;
          if (setH > 0) {
            if (currentScrollY >= setH * 2) {
              currentScrollY -= setH;
            } else if (currentScrollY < setH) {
              currentScrollY += setH;
            }
          }
        }

        window.scrollTo({
          top: currentScrollY,
          behavior: 'instant',
        });
      }

      if (isWorkPageActive) {
        animFrameId = requestAnimationFrame(step);
      } else {
        animFrameId = null;
      }
    }

    animFrameId = requestAnimationFrame(step);
  }

  function stopAutoScrollLoop() {
    if (animFrameId) {
      cancelAnimationFrame(animFrameId);
      animFrameId = null;
    }
  }

  // ── Filter Handler ──
  function setFilter(nextFilter) {
    if (activeFilter === nextFilter) return;
    activeFilter = nextFilter;
    disconnectVideoObservers();
    renderWorkPage({ deferObserver: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
    ensureSet1Position();
    currentScrollY = window.scrollY;
    initScreenVideoObserver();
  }

  // ── Event Listeners ──
  var isEventsInitialized = false;
  function initCinemaEventListeners() {
    var reel = el('cinemaScreenReel');
    if (reel) {
      reel.addEventListener('click', function (e) {
        var screen = e.target.closest('.cinema-screen');
        if (screen) {
          openFullscreenScreening(screen);
        }
      });

      reel.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          var screen = e.target.closest('.cinema-screen');
          if (screen) {
            e.preventDefault();
            openFullscreenScreening(screen);
          }
        }
      });
    }

    var room = el('workCinemaRoom');
    if (room) {
      room.querySelectorAll('[data-work-filter]').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          var targetFilter = btn.getAttribute('data-work-filter') || 'all';
          setFilter(targetFilter);
        });
      });
    }

    if (isEventsInitialized) return;
    isEventsInitialized = true;

    if (fsBackBtn) {
      fsBackBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        closeFullscreenScreening();
      });
    }

    if (fsMuteBtn) {
      fsMuteBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (!fsVideo) return;
        fsVideo.muted = !fsVideo.muted;
        if (!fsVideo.muted && fsVideo.volume === 0) {
          fsVideo.volume = 1;
        }
        syncMuteButton();
      });
    }

    if (fsInfoBtn) {
      fsInfoBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (!fsDrawer) return;
        setCreditsDrawerOpen(fsDrawer.hidden);
      });
    }

    document.addEventListener('keydown', function (e) {
      if (!isFullscreenOpen) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeFullscreenScreening();
      } else if (e.key === 'Tab' && fsOverlay && typeof trapFocus === 'function') {
        trapFocus(fsOverlay, e);
      }
    });

    window.addEventListener('wheel', function () {
      handleUserInteraction();
      checkInfiniteScrollBoundary();
    }, { passive: true });

    window.addEventListener('touchmove', function () {
      handleUserInteraction();
      checkInfiniteScrollBoundary();
    }, { passive: true });

    window.addEventListener('keydown', function (e) {
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].indexOf(e.key) !== -1) {
        if (!isFullscreenOpen) {
          handleUserInteraction();
          checkInfiniteScrollBoundary();
        }
      }
    });

    window.addEventListener('scroll', function () {
      if (!isWorkPageActive || isFullscreenOpen) return;
      var diff = Math.abs(window.scrollY - currentScrollY);
      if (diff > 8) {
        handleUserInteraction();
      }
      checkInfiniteScrollBoundary();
    }, { passive: true });
  }

  // ── Route & Lifecycle Hooks ──
  function onEnterWork() {
    isWorkPageActive = true;
    isUserInteracting = false;
    document.documentElement.style.scrollBehavior = 'auto';
    document.body.style.scrollBehavior = 'auto';

    if (entranceSettleTimer) {
      clearTimeout(entranceSettleTimer);
      entranceSettleTimer = null;
    }
    if (userInteractionTimer) {
      clearTimeout(userInteractionTimer);
      userInteractionTimer = null;
    }

    renderWorkPage({ deferObserver: true });
    ensureSet1Position();
    currentScrollY = window.scrollY;
    initScreenVideoObserver();

    startAutoScrollLoop();
  }

  function onExitWork() {
    isWorkPageActive = false;
    stopAutoScrollLoop();
    document.documentElement.style.scrollBehavior = '';
    document.body.style.scrollBehavior = '';

    if (isFullscreenOpen) {
      closeFullscreenScreening();
    }

    disconnectVideoObservers();

    var videos = document.querySelectorAll('.cinema-screen-video');
    videos.forEach(function (v) {
      detachVideoSrc(v);
    });
  }

  if (window.WorkData && typeof window.WorkData.onUpdate === 'function') {
    window.WorkData.onUpdate(function () {
      if (isWorkPageActive && !isFullscreenOpen) {
        onEnterWork();
      }
    });
  }

  function refreshLanguage() {
    if (isFullscreenOpen && lastFullscreenItem) {
      renderCreditsDrawer(lastFullscreenItem);
      syncMuteButton();
    }
    var workContainer = el('page-work');
    if (workContainer && workContainer.innerHTML.trim() !== '') {
      if (isWorkPageActive && !isFullscreenOpen) {
        var keepY = window.scrollY;
        renderWorkPage({ deferObserver: true });
        ensureSet1Position();
        if (keepY > 0) {
          var reel = el('cinemaScreenReel');
          var setH = reel ? reel.offsetHeight / 3 : 0;
          if (setH > 0 && keepY >= setH && keepY < setH * 2) {
            window.scrollTo({ top: keepY, behavior: 'instant' });
            currentScrollY = keepY;
          }
        }
        initScreenVideoObserver();
      } else if (!isWorkPageActive) {
        renderWorkPage({ deferObserver: true });
      }
    }
  }

  window.renderWorkPage = renderWorkPage;
  window.WorkCinema = {
    render: renderWorkPage,
    refreshLanguage: refreshLanguage,
    setFilter: setFilter,
    getFilter: function () { return activeFilter; },
    onEnterWork: onEnterWork,
    onExitWork: onExitWork,
    openFullscreen: openFullscreenScreening,
    closeFullscreen: closeFullscreenScreening,
    isFullscreen: function () { return isFullscreenOpen; },
    isAutoScrolling: function () { return !isUserInteracting && isWorkPageActive && !isFullscreenOpen; },
    getAutoScrollSpeed: function () { return WORK_AUTO_SCROLL_SPEED; },
    setAutoScrollSpeed: function (s) { WORK_AUTO_SCROLL_SPEED = s; },
  };
})();
