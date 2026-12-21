/**
 * src/interactions/videoTransitions.js — Video-Based Cinematic Transition System
 *
 * "STATIC HOLD HANDOFF" MODEL (Strategy B)
 *
 * Architecture:
 *   PRE-RENDERED CINEMATIC VIDEO (MP4 / H.264) + PAGE ENTRANCE CHOREOGRAPHY
 *   The transition videos are intentionally designed with a STATIC FINAL FRAME.
 *   The static hold section is a deliberate handoff to hide the DOM swap and allow
 *   the target page's entrance choreography to begin running behind the static frame.
 *
 * Contract:
 *   - Container: MP4 (H.264, yuv420p, 1920x1080, 30fps, No Audio, Black background #000000, No Alpha)
 *   - Assets:
 *       assets/transitions/intro.mp4               (Intro Opening: 2.0-3.0s, holdDuration: 0.0s)
 *       assets/transitions/home-to-work.mp4        (HOME → WORK: 1.0-1.5s, holdDuration: 0.30s)
 *       assets/transitions/work-to-profile.mp4     (WORK → PROFILE: 1.0-1.5s, holdDuration: 0.30s)
 *       assets/transitions/profile-to-contact.mp4  (PROFILE → CONTACT: 1.0-1.5s, holdDuration: 0.30s)
 *       assets/transitions/contact-to-home.mp4     (CONTACT → HOME: 1.0-1.5s, holdDuration: 0.30s)
 *
 * Sequence (Strategy B):
 *   CURRENT PAGE active
 *   ↓
 *   PLAY TRANSITION VIDEO (fullscreen black overlay)
 *   ↓
 *   CINEMATIC MOTION
 *   ↓
 *   VIDEO REACHES STATIC HOLD SECTION (video.currentTime >= video.duration - holdDuration)
 *   ↓
 *   SWITCH TARGET PAGE (DOM update + scrollTo(0,0))
 *   ↓
 *   RUN TARGET PAGE ENTRANCE CHOREOGRAPHY (.enter-home, .enter-work, .enter-profile, .enter-contact)
 *   ↓
 *   VIDEO CONTINUES HOLDING STATIC FRAME (opacity: 1, visibility: visible, pointer-events: none)
 *   ↓
 *   VIDEO ENDS (video.ended event)
 *   ↓
 *   HIDE VIDEO (instant cut, no fade, no crossfade, no black gap)
 *   ↓
 *   TARGET PAGE REMAINS VISIBLE AND FULLY INTERACTIVE
 *
 * Fallback:
 *   If an MP4 asset is missing or fails to load, gracefully performs a short CSS fallback
 *   transition and logs: [TransitionVideo] Missing asset: <path>
 */

(function () {
  'use strict';

  var R2_TRANSITION_BASE = 'https://pub-2cc56f19f7ba4dae92294d5baaa8cfc6.r2.dev/transitions/';

  // Configurable Transition Timing Model ("STATIC HOLD HANDOFF" - Strategy B)
  var TRANSITION_CONFIG = {
    'intro': {
      src: R2_TRANSITION_BASE + 'intro.mp4',
      holdDuration: 0.0
    },
    'home-to-work': {
      src: R2_TRANSITION_BASE + 'home-to-work.mp4',
      holdDuration: 0.35
    },
    'work-to-profile': {
      src: R2_TRANSITION_BASE + 'work-to-profile.mp4',
      holdDuration: 0.35
    },
    'profile-to-contact': {
      src: R2_TRANSITION_BASE + 'profile-to-contact.mp4',
      holdDuration: 0.35
    },
    'contact-to-home': {
      src: R2_TRANSITION_BASE + 'contact-to-home.mp4',
      holdDuration: 0.35
    }
  };

  // Real R2 MP4 video transitions enabled by default (gracefully falls back to CSS shutter)
  var VIDEO_TRANSITIONS_ENABLED = window.__ENABLE_VIDEO_TRANSITIONS !== false;
  var PLAYBACK_RATE = 1.5; // 3.0s clip -> crisp ~2.0s transition
  var blobUrlCache = {};
  var preloadStarted = false;

  var overlayEl = null;
  var videoEl = null;
  var isTransitioning = false;
  var currentTransitionName = null;
  var hasSwitched = false;
  var animFrameId = null;
  var fallbackTimer = null;
  var watchdogTimer = null;
  var hasIntroPlayed = false;

  function getElements() {
    if (!overlayEl) {
      overlayEl = document.getElementById('pageTransitionVideo');
    }
    if (!videoEl) {
      videoEl = document.getElementById('pageTransitionVideoElement');
    }
    return { overlay: overlayEl, video: videoEl };
  }

  /**
   * Helper to resolve transition config for any given page pair
   */
  function getRouteConfig(fromPage, toPage) {
    var key = (fromPage || 'home') + '-to-' + (toPage || 'work');
    if (TRANSITION_CONFIG[key]) {
      return { key: key, resolvedKey: key, config: TRANSITION_CONFIG[key] };
    }

    // Default sequential loop mappings for non-adjacent transitions
    var fallbackMap = {
      'home-to-profile': 'home-to-work',
      'home-to-contact': 'contact-to-home',
      'work-to-home': 'contact-to-home',
      'work-to-contact': 'work-to-profile',
      'profile-to-home': 'contact-to-home',
      'profile-to-work': 'work-to-profile',
      'contact-to-work': 'home-to-work',
      'contact-to-profile': 'profile-to-contact'
    };

    var fallbackKey = fallbackMap[key] || 'home-to-work';
    return {
      key: key,
      resolvedKey: fallbackKey,
      config: TRANSITION_CONFIG[fallbackKey] || {
        src: R2_TRANSITION_BASE + fallbackKey + '.mp4',
        holdDuration: 0.35
      }
    };
  }

  /**
   * Preload transition video assets into in-memory Blob URLs for instant 0ms start
   */
  function preloadAssets(routes) {
    if (!VIDEO_TRANSITIONS_ENABLED) return;
    if (typeof fetch !== 'function' || typeof URL === 'undefined' || !URL.createObjectURL) return;
    try {
      if (navigator.connection && navigator.connection.saveData) return;
    } catch (e) {}

    var list = routes || ['home-to-work', 'work-to-profile', 'profile-to-contact', 'contact-to-home'];
    var idx = 0;

    function next() {
      if (idx >= list.length) return;
      var name = list[idx++];
      var item = TRANSITION_CONFIG[name];
      if (!item || !item.src || blobUrlCache[name]) {
        next();
        return;
      }
      fetch(item.src, { mode: 'cors', credentials: 'omit' })
        .then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.blob();
        })
        .then(function (blob) {
          blobUrlCache[name] = URL.createObjectURL(blob);
        })
        .catch(function () {})
        .then(function () {
          setTimeout(next, 120);
        });
    }

    next();
  }

  function scheduleBackgroundPreload() {
    if (preloadStarted || !VIDEO_TRANSITIONS_ENABLED) return;
    preloadStarted = true;
    setTimeout(function () {
      preloadAssets(['home-to-work', 'work-to-profile', 'profile-to-contact', 'contact-to-home']);
    }, 1200);
  }

  /**
   * Hide the video transition overlay cleanly and immediately at video.ended
   * (No crossfade, no fading out before video.ended, no black gap)
   */
  function hideOverlay(callback) {
    var els = getElements();
    if (els.overlay) {
      els.overlay.classList.remove('active');
      els.overlay.setAttribute('aria-hidden', 'true');
    }
    if (els.video) {
      try {
        els.video.pause();
      } catch (e) { }
    }
    if (animFrameId) {
      cancelAnimationFrame(animFrameId);
      animFrameId = null;
    }
    if (fallbackTimer) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    if (watchdogTimer) {
      clearTimeout(watchdogTimer);
      watchdogTimer = null;
    }
    if (typeof callback === 'function') {
      callback();
    }
  }

  /**
   * Graceful fallback to CSS shutter blade if network is slow or video fails
   */
  function executeFallback(src, fromPage, toPage, onSwitchState, onDone) {
    console.warn('[TransitionVideo] Falling back to CSS shutter: ' + src);
    hideOverlay();

    var finishDone = function () {
      isTransitioning = false;
      currentTransitionName = null;
      hasSwitched = true;
      if (typeof onDone === 'function') {
        onDone();
      }
    };

    if (window.PageTransitions && typeof window.PageTransitions.execute === 'function') {
      var started = window.PageTransitions.execute(fromPage, toPage, onSwitchState, finishDone);
      if (started) return;
    }

    if (typeof onSwitchState === 'function') {
      onSwitchState();
    }
    window.scrollTo(0, 0);
    if (window.PageTransitions && typeof window.PageTransitions.runEntrance === 'function') {
      window.PageTransitions.runEntrance(toPage);
    }
    finishDone();
  }

  /**
   * Play the mandatory initial intro opening video
   *
   * Intro sequence:
   *   Screen starts BLACK
   *   → play assets/transitions/intro.mp4
   *   → finish intro
   *   → reveal HOME
   *   → run HOME choreography
   */
  function playIntro(onDone, targetPage) {
    hasIntroPlayed = true;
    isTransitioning = false;
    currentTransitionName = null;

    var revealEl = document.getElementById('pageReveal');
    if (revealEl) {
      revealEl.classList.add('done');
    }
    document.body.classList.remove('loading');

    if (typeof onDone === 'function') {
      onDone();
    }
  }


  /**
   * Main Route Video Transition Player — "STATIC HOLD HANDOFF" (Strategy B)
   *
   * Flow:
   *   1. Video starts playing (fullscreen overlay active)
   *   2. At switchTime = duration - holdDuration:
   *      - Activate target page in DOM
   *      - Reset scroll to top
   *      - Trigger target page entrance choreography (.enter-work, .enter-profile, etc.)
   *   3. Video continues holding static frame (opacity 1, visibility visible)
   *   4. At video.ended:
   *      - Hide transition video cleanly (instant cut, no fade, no crossfade)
   *      - Release transition lock
   *      - Target page is revealed already mid-way or at intended entrance state
   *
   * @param {string} fromPage — Current page ID (e.g. 'home')
   * @param {string} toPage   — Target page ID (e.g. 'work')
   * @param {Function} onSwitchState — Callback to swap active views in DOM
   * @param {Function} onDone — Callback when transition finishes
   */
  function playTransition(fromPage, toPage, onSwitchState, onDone) {
    if (isTransitioning || (window.PageTransitions && window.PageTransitions.isTransitioning())) {
      return false; // Transition Lock: ignore repeated clicks
    }

    var routeInfo = getRouteConfig(fromPage, toPage);
    currentTransitionName = routeInfo.key;

    if (!VIDEO_TRANSITIONS_ENABLED) {
      isTransitioning = true;
      var finishDelegated = function () {
        isTransitioning = false;
        currentTransitionName = null;
        if (typeof onDone === 'function') {
          onDone();
        }
      };

      if (window.PageTransitions && typeof window.PageTransitions.execute === 'function') {
        var started = window.PageTransitions.execute(fromPage, toPage, onSwitchState, finishDelegated);
        if (!started) {
          isTransitioning = false;
          currentTransitionName = null;
        }
        return started;
      }

      if (typeof onSwitchState === 'function') {
        onSwitchState();
      }
      window.scrollTo(0, 0);
      finishDelegated();
      return true;
    }

    isTransitioning = true;
    hasSwitched = false;

    var config = routeInfo.config;

    var els = getElements();
    if (!els.overlay || !els.video) {
      executeFallback(config.src, fromPage, toPage, onSwitchState, onDone);
      return true;
    }

    var video = els.video;
    var overlay = els.overlay;
    var hasHandledError = false;
    var mediaSrc = blobUrlCache[routeInfo.resolvedKey] || config.src;

    overlay.classList.add('active');
    overlay.setAttribute('aria-hidden', 'false');

    function applyPlaybackRate() {
      try {
        if (video.playbackRate !== PLAYBACK_RATE) {
          video.playbackRate = PLAYBACK_RATE;
        }
      } catch (e) {}
    }

    function cleanupListeners() {
      video.removeEventListener('timeupdate', checkProgress);
      video.removeEventListener('ended', handleVideoEnd);
      video.removeEventListener('error', handleVideoError);
      video.removeEventListener('loadedmetadata', applyPlaybackRate);
      video.removeEventListener('playing', applyPlaybackRate);
      if (animFrameId) {
        cancelAnimationFrame(animFrameId);
        animFrameId = null;
      }
      if (fallbackTimer) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      if (watchdogTimer) {
        clearTimeout(watchdogTimer);
        watchdogTimer = null;
      }
    }

    /**
     * Switch target page and trigger entrance choreography BEHIND the static hold frame
     */
    function switchPageNow() {
      if (hasSwitched) return;
      hasSwitched = true;

      // 1. Switch active page in DOM
      if (typeof onSwitchState === 'function') {
        onSwitchState();
      }

      // 2. Reset scroll to top
      window.scrollTo(0, 0);

      // 3. Trigger target page entrance choreography behind static frame
      if (window.PageTransitions && typeof window.PageTransitions.runEntrance === 'function') {
        window.PageTransitions.runEntrance(toPage);
      }
    }

    function getSwitchTime() {
      var duration = video.duration || 0;
      var hold = typeof config.holdDuration === 'number' ? config.holdDuration : 0.30;
      return Math.max(0, duration - hold);
    }

    function checkProgress() {
      if (!hasSwitched && video.duration > 0) {
        var switchTime = getSwitchTime();
        if (video.currentTime >= switchTime) {
          switchPageNow();
        }
      }
    }

    // High precision frame tracking via requestAnimationFrame
    function trackFrames() {
      checkProgress();
      if (!video.paused && !video.ended) {
        animFrameId = requestAnimationFrame(trackFrames);
      }
    }

    /**
     * At video.ended:
     *   - Hide transition video (instant cut, no fade/crossfade)
     *   - Release transition lock
     *   - Target page remains visible and interactive
     */
    function handleVideoEnd() {
      cleanupListeners();
      switchPageNow(); // Ensure target page was activated

      hideOverlay(function () {
        isTransitioning = false;
        currentTransitionName = null;
        if (typeof onDone === 'function') {
          onDone();
        }
      });
    }

    function handleVideoError() {
      if (hasHandledError) return;
      hasHandledError = true;
      cleanupListeners();
      executeFallback(config.src, fromPage, toPage, onSwitchState, onDone);
    }

    video.addEventListener('timeupdate', checkProgress);
    video.addEventListener('ended', handleVideoEnd);
    video.addEventListener('error', handleVideoError);
    video.addEventListener('loadedmetadata', applyPlaybackRate);
    video.addEventListener('playing', applyPlaybackRate);

    // Fallback timeout: if stream cannot buffer in time, fall back to CSS shutter
    fallbackTimer = setTimeout(function () {
      if (video.readyState < 2) {
        handleVideoError();
      }
    }, 1400);

    // Safety watchdog: never allow a stalled video to lock navigation forever
    watchdogTimer = setTimeout(function () {
      if (isTransitioning) {
        handleVideoEnd();
      }
    }, 4200);

    video.src = mediaSrc;
    video.currentTime = 0;
    applyPlaybackRate();
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');

    var playPromise = video.play();
    if (playPromise !== undefined) {
      playPromise.then(function () {
        applyPlaybackRate();
        animFrameId = requestAnimationFrame(trackFrames);
      }).catch(function () {
        handleVideoError();
      });
    }

    return true;
  }

  // Kick off gentle background Blob preloading after initial load
  if (document.readyState === 'complete') {
    scheduleBackgroundPreload();
  } else {
    window.addEventListener('load', scheduleBackgroundPreload);
  }

  // Diagnostics & Status API
  window.VideoTransitions = {
    playIntro: playIntro,
    play: playTransition,
    isPlaying: function () {
      return isTransitioning || !!(window.PageTransitions && window.PageTransitions.isTransitioning());
    },
    getCurrentTransition: function () {
      return currentTransitionName;
    },
    getCurrentTime: function () {
      return videoEl ? videoEl.currentTime : 0;
    },
    getDuration: function () {
      return videoEl ? videoEl.duration : 0;
    },
    getSwitchState: function () {
      return hasSwitched;
    },
    getStatus: function () {
      var currConfig = currentTransitionName ? TRANSITION_CONFIG[currentTransitionName] : null;
      var dur = videoEl ? videoEl.duration : 0;
      var hold = currConfig && typeof currConfig.holdDuration === 'number' ? currConfig.holdDuration : 0.30;
      return {
        isPlaying: isTransitioning,
        currentTransition: currentTransitionName,
        currentTime: videoEl ? videoEl.currentTime : 0,
        duration: dur,
        hasSwitched: hasSwitched,
        holdDuration: hold,
        switchTime: Math.max(0, dur - hold)
      };
    },
    getConfig: function () {
      return TRANSITION_CONFIG;
    },
    preload: preloadAssets
  };

})();
