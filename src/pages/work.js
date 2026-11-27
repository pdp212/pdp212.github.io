/**
 * src/pages/work.js — WORK Cinema / Screening Room View
 *
 * Implements the Dark Cinema / Screening Room UI/UX specification (info/promt):
 * - Continuous moving vertical video wall where adjacent video screens visually touch (0 gap, 0 margin)
 * - Minimalist film archive labels: TAG (top-left) & NAME (bottom-right)
 * - Smooth auto-scroll loop (0.25–0.45 px/frame)
 * - User scroll / wheel / touch intervention (temporary pause + gentle auto-resume)
 * - Click video -> Minimalist Fullscreen Screening Mode (dominant video, audio unmuted)
 * - Text-only BACK control at right-center with large touch target
 * - Full keyboard (ESC, TAB, ENTER, SPACE) & safe-area touch a11y
 * - Respects prefers-reduced-motion
 */

(function () {
  'use strict';

  // ── Configurable Parameters (info/promt Section 6, 7, 19) ──
  var WORK_AUTO_SCROLL_SPEED    = 0.35; // px / frame (normalized 60fps)
  var WORK_SCROLL_RESUME_DELAY  = 2000; // ms of inactivity before auto-scroll resumes
  var WORK_ENTRANCE_SETTLE_DELAY = 850;  // ms before auto-scroll starts after entrance reveal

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

  // DOM references for Fullscreen
  var fsOverlay = null;
  var fsVideo = null;
  var fsBackBtn = null;
  var fsMuteBtn = null;

  function syncMuteButton() {
    if (!fsMuteBtn || !fsVideo) return;
    var isMuted = !!fsVideo.muted;
    fsMuteBtn.textContent = isMuted ? 'SOUND: OFF' : 'SOUND: ON';
    fsMuteBtn.setAttribute('aria-pressed', isMuted ? 'true' : 'false');
    fsMuteBtn.setAttribute('aria-label', isMuted ? 'Unmute screening audio' : 'Mute screening audio');
  }

  function isReducedMotion() {
    if (window.__forceFullMotion === true) return false;
    if (window.__forceReducedMotion === true) return true;
    if (window.PageTransitions && typeof window.PageTransitions.isReducedMotion === 'function') {
      return window.PageTransitions.isReducedMotion();
    }
    var mq = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    return !!(mq && mq.matches);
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
      { id: 'work-master', key: 'WED_PHUNGTUONG.wed.mp4', tag: 'WED', name: 'PHUNGTUONG', url: 'https://pub-2cc56f19f7ba4dae92294d5baaa8cfc6.r2.dev/WED_PHUNGTUONG.wed.mp4' }
    ];
  }

  // ── Render Cinema Screening Room ──
  function renderWorkPage(options) {
    var container = el('page-work');
    if (!container) return;

    var deferObserver = !!(options && options.deferObserver);

    // Architecture Flow #8: If WorkData is still loading, wait for ready() before rendering
    if (window.WorkData && window.WorkData.getStatus() === 'loading' && !window.WorkData.getVideos()) {
      window.WorkData.ready().then(function () {
        if (isWorkPageActive && !isFullscreenOpen) {
          renderWorkPage();
        }
      });
      return;
    }

    var workItems = getWorkVideos();
    if (!workItems || workItems.length === 0) return;

    // 1 Base set contains at least 6 screens
    var baseSet = [];
    while (baseSet.length < 6) {
      baseSet = baseSet.concat(workItems);
    }

    // 3-Set Infinite Reel Architecture: Set 0 (Top buffer), Set 1 (Active middle set), Set 2 (Bottom buffer)
    var reelItems = baseSet.concat(baseSet, baseSet);

    var screensHtml = '';
    reelItems.forEach(function (item, index) {
      var displayTag = item.tag || 'FILM';
      var displayName = item.name || 'UNTITLED';
      var safeTag = typeof escapeHtml === 'function' ? escapeHtml(displayTag) : displayTag;
      var safeName = typeof escapeHtml === 'function' ? escapeHtml(displayName) : displayName;
      var safeVideoUrl = typeof safeUrl === 'function' ? safeUrl(item.url) : item.url;
      var screenId = 'cinema-screen-' + index;

      screensHtml += ''
        + '<article class="cinema-screen work-cinema-screen" id="' + screenId + '" data-index="' + index + '" data-url="' + safeVideoUrl + '" data-tag="' + safeTag + '" data-name="' + safeName + '" tabindex="0" role="button" aria-label="Screening: ' + safeTag + ' — ' + safeName + '. Click to enter fullscreen screening">'
        +   '<div class="cinema-screen-media">'
        +     '<video class="cinema-screen-video" data-src="' + safeVideoUrl + '" loading="lazy" width="1920" height="1080" loop muted playsinline webkit-playsinline preload="none">'
        +     '</video>'
        +     '<div class="cinema-film-grain" aria-hidden="true"></div>'
        +     '<div class="cinema-screen-curtain" aria-hidden="true"></div>'
        +   '</div>'
        +   '<div class="cinema-screen-meta">'
        +     '<span class="cinema-meta-tag">' + safeTag + '</span>'
        +     '<span class="cinema-meta-name">' + safeName + '</span>'
        +   '</div>'
        + '</article>';
    });

    container.innerHTML = ''
      + '<section class="work-cinema-room" id="workCinemaRoom" aria-label="Dark Cinema Screening Room">'
      +   '<div class="cinema-micro-annotation" aria-hidden="true">'
      +     '<span class="cinema-anno-left">[ PDP ARCHIVE ]</span>'
      +     '<span class="cinema-anno-right"><span class="cinema-anno-dot"></span> CONTINUOUS REEL</span>'
      +   '</div>'
      +   '<div class="cinema-screen-reel" id="cinemaScreenReel" role="feed" aria-label="Continuous video screening reel">'
      +     screensHtml
      +   '</div>'
      + '</section>';

    // Cache fullscreen elements
    fsOverlay = el('cinemaFullscreenOverlay');
    fsVideo   = el('cinemaFullscreenVideo');
    fsBackBtn = el('cinemaBackBtn');
    fsMuteBtn = el('cinemaMuteBtn');

    // Attach Interaction Listeners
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
        playPromise.catch(function () {
          // Silently handle autoplay restrictions
        });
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

    // Tier 1: Attach src within 600px of viewport, release far-offscreen buffers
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
      threshold: 0.01
    });

    // Tier 2: Play muted preview when screen enters near-viewport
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
      threshold: 0.15
    });

    var screens = document.querySelectorAll('.cinema-screen');
    screens.forEach(function (screen) {
      loadObserver.observe(screen);
      playObserver.observe(screen);
    });
  }

  // ── Fullscreen Screening Actions (info/promt Section 9, 10, 11, 12, 13) ──
  function openFullscreenScreening(screenEl) {
    if (!screenEl || isFullscreenOpen) return;

    var videoUrl = screenEl.getAttribute('data-url');
    if (!videoUrl) return;

    lastActiveScreenEl = screenEl;
    savedScrollY = window.scrollY;
    isFullscreenOpen = true;
    isUserInteracting = true; // Freeze auto-scroll

    if (!fsOverlay || !fsVideo || !fsBackBtn || !fsMuteBtn) {
      fsOverlay = el('cinemaFullscreenOverlay');
      fsVideo   = el('cinemaFullscreenVideo');
      fsBackBtn = el('cinemaBackBtn');
      fsMuteBtn = el('cinemaMuteBtn');
    }

    if (!fsOverlay || !fsVideo) return;

    // 1. Reset playback to 00:00 & set source
    fsVideo.pause();
    fsVideo.currentTime = 0;
    fsVideo.src = videoUrl;
    fsVideo.load();

    // 2. Open overlay
    fsOverlay.classList.add('active');
    fsOverlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    // 3. Audio & Playback: reset currentTime = 0, muted = false, volume = 1, then play()
    fsVideo.currentTime = 0;
    fsVideo.muted = false;
    fsVideo.volume = 1;
    syncMuteButton();
    var playPromise = fsVideo.play();
    if (playPromise !== undefined) {
      playPromise.catch(function (err) {
        // Autoplay policy fallback: try muted then let user unmute via SOUND button
        console.warn('[Work Cinema] Unmuted playback prevented by browser policy, falling back to muted:', err);
        fsVideo.muted = true;
        syncMuteButton();
        fsVideo.play().catch(function () {});
      });
    }

    // 4. Focus BACK control for keyboard accessibility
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
    }

    if (fsOverlay) {
      fsOverlay.classList.remove('active');
      fsOverlay.setAttribute('aria-hidden', 'true');
    }

    document.body.style.overflow = '';
    isFullscreenOpen = false;

    // Restore previous reel scroll position instantly without jump
    window.scrollTo({
      top: savedScrollY,
      behavior: 'instant'
    });
    currentScrollY = savedScrollY;

    // Restore focus to previously clicked screen without hijacking scroll
    if (lastActiveScreenEl && typeof lastActiveScreenEl.focus === 'function') {
      try {
        lastActiveScreenEl.focus({ preventScroll: true });
      } catch (e) {
        lastActiveScreenEl.focus();
      }
    }

    // Resume auto-scroll immediately upon return to reel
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

    // Scrolling DOWN past Set 1 into Set 2: Seamlessly shift back by 1 set (into Set 1)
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
    }
    // Scrolling UP past Set 1 into Set 0: Seamlessly shift forward by 1 set (into Set 1)
    else if (currentY < setH) {
      isBoundaryShifting = true;
      var targetY = currentY + setH;
      try {
        window.scrollTo({ top: targetY, behavior: 'instant' });
      } catch (e) {
        window.scrollTo(0, targetY);
      }
      currentScrollY = targetY;
      requestAnimationFrame(function () {
        isBoundaryShifting = false;
      });
    }
  }

  // ── Auto-Scroll Engine (info/promt Section 6, 7) ──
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
      var dt = (now - lastFrameTime) / (1000 / 60); // Normalize to 60fps
      lastFrameTime = now;

      // Cap dt to prevent leap jumps if tab was backgrounded
      if (dt > 3) dt = 3;

      if (isWorkPageActive && !isFullscreenOpen && !isUserInteracting && !window.__forceReducedMotion) {
        currentScrollY += WORK_AUTO_SCROLL_SPEED * dt;

        var reel = el('cinemaScreenReel');
        if (reel) {
          var totalH = reel.offsetHeight;
          var setH = totalH / 3;
          if (setH > 0) {
            if (currentScrollY >= setH * 2) {
              // Seamless infinite wrap to Set 1
              currentScrollY -= setH;
            } else if (currentScrollY < setH) {
              currentScrollY += setH;
            }
          }
        }

        window.scrollTo({
          top: currentScrollY,
          behavior: 'instant'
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

  // ── Event Listeners ──
  var isEventsInitialized = false;
  function initCinemaEventListeners() {
    var reel = el('cinemaScreenReel');
    if (!reel) return;

    // Click / Enter on Cinema Screen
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

    if (isEventsInitialized) return;
    isEventsInitialized = true;

    // BACK button click
    if (fsBackBtn) {
      fsBackBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        closeFullscreenScreening();
      });
    }

    // SOUND mute/unmute button click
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

    // Global Keydown (ESC to close fullscreen, Tab focus trap inside overlay)
    document.addEventListener('keydown', function (e) {
      if (!isFullscreenOpen) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeFullscreenScreening();
      } else if (e.key === 'Tab' && fsOverlay && typeof trapFocus === 'function') {
        trapFocus(fsOverlay, e);
      }
    });

    // User Scroll Intervention: genuine manual scrolling (wheel, touch drag, keyboard scroll)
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

    // Detect native scrollbar drag without false-triggering on auto-scroll
    window.addEventListener('scroll', function () {
      if (!isWorkPageActive || isFullscreenOpen) return;
      var diff = Math.abs(window.scrollY - currentScrollY);
      // Auto-scroll moves ~0.35px per frame. If diff > 8px, user manually scrolled / dragged scrollbar.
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

    // Render DOM with lazy data-src first, position at Set 1, THEN attach viewport observers
    renderWorkPage({ deferObserver: true });
    ensureSet1Position();
    currentScrollY = window.scrollY;
    initScreenVideoObserver();

    // Start auto-scroll loop immediately (info/promt Section 6)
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

    // Pause and release all reel video buffers
    var videos = document.querySelectorAll('.cinema-screen-video');
    videos.forEach(function (v) {
      detachVideoSrc(v);
    });
  }

  // ── WorkData Manifest Dynamic Sync ──
  if (window.WorkData && typeof window.WorkData.onUpdate === 'function') {
    window.WorkData.onUpdate(function (newVideos, source) {
      // Only re-render when Work view is active and fullscreen overlay is not open
      if (isWorkPageActive && !isFullscreenOpen) {
        renderWorkPage();
      }
    });
  }

  // ── Public API ──
  window.renderWorkPage = renderWorkPage;
  window.WorkCinema = {
    render: renderWorkPage,
    onEnterWork: onEnterWork,
    onExitWork: onExitWork,
    openFullscreen: openFullscreenScreening,
    closeFullscreen: closeFullscreenScreening,
    isFullscreen: function () { return isFullscreenOpen; },
    isAutoScrolling: function () { return !isUserInteracting && isWorkPageActive && !isFullscreenOpen; },
    getAutoScrollSpeed: function () { return WORK_AUTO_SCROLL_SPEED; },
    setAutoScrollSpeed: function (s) { WORK_AUTO_SCROLL_SPEED = s; }
  };

})();
