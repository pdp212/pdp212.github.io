/**
 * data/work-data.js — Production Data Layer for WORK Cinema
 *
 * Combines Cloudflare R2 streaming masters (data/work-manifest.json) with
 * role-tagged Production / Post-Production metadata and external YouTube embeds
 * (Behance production archive).
 */

(function () {
  'use strict';

  var DEFAULT_MANIFEST_URL = 'data/work-manifest.json';
  var PRODUCTION_R2_STREAM_URL = 'https://pub-2cc56f19f7ba4dae92294d5baaa8cfc6.r2.dev/WED_PHUNGTUONG.wed.mp4';

  var R2_PROJECT_META = {
    'can2016_gyro_speedram.mp4': {
      categories: ['production', 'post-production'],
      role: 'Event Videographer & Colorist (Delog / Rec.709 Grading)',
      client: 'Viettien House',
      partner: 'FADIN & UDY Agency',
      date: 'November 2026',
      deliverables: 'Event Recap Video, Full S-Log3 Raw Footage & Custom Graded Rec.709 Delivery',
      gear: 'Sony FX3 · Sony FE 16-35mm f/2.8 GM / Tamron 28-75mm f/2.8 G2 · DJI RS 3 Pro',
      colorWorkflow: '10-bit 4:2:2 S-Log3 / S-Gamut3.Cine; batch color-managed & delogged to Rec.709 in DaVinci Resolve',
    },
    'RECAP_EDVN2026_wedr2.002.mp4': {
      categories: ['production', 'post-production'],
      role: 'Production & Post-Production',
    },
    'SHORT_BAMBIBEERCLUB.mp4': {
      categories: ['production', 'post-production'],
      role: 'Production & Post-Production',
    },
    'WED_PHUNGTUONG.wed.mp4': {
      categories: ['post-production'],
      role: 'Post-Production',
    },
    'WED_TUTRA.001.mp4': {
      categories: ['post-production'],
      role: 'Post-Production',
    },
  };

  var EXTERNAL_PROJECTS = [
    {
      id: 'yt-phia-sau-con-mua',
      key: 'yt-phia-sau-con-mua',
      mediaType: 'youtube',
      youtubeId: 'ysOPRJvEzuU',
      extraVideos: [
        { label: 'Official MV', youtubeId: 'ysOPRJvEzuU' },
        { label: 'Official Teaser', youtubeId: 'Q7Pc5672qXA' },
      ],
      url: 'https://www.youtube.com/watch?v=ysOPRJvEzuU',
      tag: 'MUSIC',
      name: 'Phía Sau Cơn Mưa — Libber Band',
      categories: ['production'],
      role: 'Technical Crew (On-Set Production)',
      client: 'Libber Band',
      partner: 'Silver Swallows Studio · Dir. Dương UK',
      date: 'June 2026',
      deliverables: 'Official Music Video & Official Teaser',
      gear: 'CINEB Equipment · Studio Production at Silver Swallows Studio',
      poster: 'assets/images/projects/phia-sau-con-mua.webp',
    },
    {
      id: 'yt-don-xuan',
      key: 'yt-don-xuan',
      mediaType: 'youtube',
      youtubeId: 'uHzzGX5Y3Ws',
      url: 'https://www.youtube.com/watch?v=uHzzGX5Y3Ws',
      tag: 'MUSIC',
      name: 'Đón Xuân & Điệp khúc Mùa xuân',
      categories: ['production'],
      role: 'Camera Operator & Lighting',
      client: 'Duy Tan University',
      partner: 'Silver Swallows Studio',
      date: '2026',
      poster: 'assets/images/projects/don-xuan.webp',
      behanceUrl: 'https://www.behance.net/gallery/250327333/Don-xuan-Dip-khuc-Mua-xuan',
      btsImages: ['assets/images/projects/bts-mv-set.webp'],
    },
    {
      id: 'yt-twinkling-yuletide',
      key: 'yt-twinkling-yuletide',
      mediaType: 'youtube',
      youtubeId: '1DV5bg-ThK4',
      url: 'https://www.youtube.com/watch?v=1DV5bg-ThK4',
      tag: 'MUSIC',
      name: 'Twinkling Yuletide Medley | Khải Yến',
      categories: ['production'],
      role: 'Lighting',
      client: 'Khải Yến Official',
      partner: 'Silver Swallows Studio',
      date: '2025',
      poster: 'assets/images/projects/twinkling-yuletide.webp',
      behanceUrl: 'https://www.behance.net/gallery/247619573/TWINKLING-YULETIDE-MEDLEY-Khi-Yn',
      btsImages: ['assets/images/projects/bts-christmas-lighting.webp'],
    },
    {
      id: 'yt-green-christmas',
      key: 'yt-green-christmas',
      mediaType: 'youtube',
      youtubeId: 'qnEnvB45HGA',
      url: 'https://www.youtube.com/watch?v=qnEnvB45HGA',
      tag: 'MUSIC',
      name: 'Green Christmas in White',
      categories: ['production'],
      role: 'Camera Assistant',
      client: 'Khải Yến ft. Hồng Minh · Duy Tan University',
      partner: 'Silver Swallows Studio',
      date: '2025',
      poster: 'assets/images/projects/green-christmas.webp',
      behanceUrl: 'https://www.behance.net/gallery/247618315/Green-Christmas-in-White',
      btsImages: ['assets/images/projects/bts-christmas-camera.webp'],
    },
    {
      id: 'yt-sao-cha-khong',
      key: 'yt-sao-cha-khong',
      mediaType: 'youtube',
      youtubeId: 'ifEdbLs5h0Y',
      extraVideos: [
        { label: 'Full Film', youtubeId: 'ifEdbLs5h0Y' },
        { label: 'Trailer', youtubeId: '4TaJE_bJXTU' },
        { label: 'BTS', youtubeId: '0829UG9vulw' },
      ],
      url: 'https://www.youtube.com/watch?v=ifEdbLs5h0Y',
      tag: 'SHORT FILM',
      name: 'Sao Cha Không',
      categories: ['production', 'post-production'],
      role: 'Director & Post-Production',
      client: 'Bee Media & Blue Team',
      date: '2023',
      poster: 'assets/images/projects/sao-cha-khong.webp',
      behanceUrl: 'https://www.behance.net/gallery/243354705/Short-Film-Sao-Cha-Khong',
    },
  ];

  // R2 Fallback: streams directly from Cloudflare R2 — zero local Git MP4 dependency
  var R2_FALLBACK_VIDEOS = [
    {
      key: 'WED_PHUNGTUONG.wed.mp4',
      url: PRODUCTION_R2_STREAM_URL,
      tag: 'WED',
      name: 'Phung & Tuong',
    },
  ];

  function parseKey(key) {
    if (!key) return { tag: 'FILM', name: 'UNTITLED' };
    var lastDot = key.lastIndexOf('.');
    var base = lastDot !== -1 ? key.substring(0, lastDot) : key;
    var firstUnderscore = base.indexOf('_');
    if (firstUnderscore === -1) {
      return { tag: 'FILM', name: base };
    }
    return {
      tag: base.substring(0, firstUnderscore),
      name: base.substring(firstUnderscore + 1),
    };
  }

  function normalizeItem(raw, index) {
    if (!raw) return null;
    var key = raw.key || ('video-' + (index + 1) + '.mp4');
    var parsed = parseKey(key);
    var meta = R2_PROJECT_META[key] || {};
    var tag = raw.tag || parsed.tag || 'FILM';
    var name = raw.name || parsed.name || 'UNTITLED';
    var mediaType = raw.mediaType || 'video';
    var url = raw.url || ('https://pub-2cc56f19f7ba4dae92294d5baaa8cfc6.r2.dev/' + key);
    var categories = Array.isArray(raw.categories) && raw.categories.length
      ? raw.categories.slice()
      : (Array.isArray(meta.categories) && meta.categories.length ? meta.categories.slice() : ['post-production']);

    return {
      id: raw.id || ('work-' + (index + 1)),
      key: key,
      tag: tag,
      name: name,
      url: url,
      mediaType: mediaType,
      youtubeId: raw.youtubeId || null,
      extraVideos: Array.isArray(raw.extraVideos) ? raw.extraVideos.slice() : null,
      poster: raw.poster || null,
      categories: categories,
      role: raw.role || meta.role || 'Post-Production',
      client: raw.client || meta.client || null,
      partner: raw.partner || meta.partner || null,
      date: raw.date || meta.date || null,
      deliverables: raw.deliverables || meta.deliverables || null,
      gear: raw.gear || meta.gear || null,
      colorWorkflow: raw.colorWorkflow || meta.colorWorkflow || null,
      behanceUrl: raw.behanceUrl || meta.behanceUrl || null,
      btsImages: Array.isArray(raw.btsImages) ? raw.btsImages.slice() : (Array.isArray(meta.btsImages) ? meta.btsImages.slice() : null),
    };
  }

  var currentItems = null;
  var currentR2Items = null;
  var currentSource = 'loading';
  var currentStatus = 'loading';
  var listeners = [];
  var initialLoadPromise = null;

  window.__WORK_DATA_SOURCE = currentSource;

  function isDebugEnabled() {
    return window.__WORK_DATA_DEBUG === true ||
      (window.location && window.location.search && window.location.search.indexOf('debug=1') !== -1);
  }

  function debugLog() {
    if (isDebugEnabled() && typeof console !== 'undefined' && typeof console.log === 'function') {
      console.log.apply(console, arguments);
    }
  }

  function notifyListeners() {
    listeners.forEach(function (listener) {
      try {
        listener(currentItems, currentSource);
      } catch (e) {
        console.error('[WORK DATA] Listener error:', e);
      }
    });
  }

  function buildCombinedItems(r2RawList) {
    var r2Normalized = r2RawList.map(normalizeItem).filter(Boolean);
    var externalNormalized = EXTERNAL_PROJECTS.map(function (item, idx) {
      return normalizeItem(item, r2Normalized.length + idx);
    }).filter(Boolean);
    currentR2Items = r2Normalized;
    return r2Normalized.concat(externalNormalized);
  }

  function loadVideos(customUrl) {
    var targetUrl = customUrl || window.WORK_MANIFEST_URL || DEFAULT_MANIFEST_URL;
    currentStatus = 'loading';

    debugLog('[WORK DATA] manifest URL:', targetUrl);

    var promise = fetch(targetUrl, { cache: 'no-cache' })
      .then(function (res) {
        debugLog('[WORK DATA] HTTP status:', res.status, res.statusText);
        if (!res.ok) {
          throw new Error('HTTP ' + res.status + ' ' + res.statusText);
        }
        return res.json();
      })
      .then(function (data) {
        if (!Array.isArray(data) || data.length === 0) {
          throw new Error('Manifest payload is empty or not an array');
        }

        var combined = buildCombinedItems(data);
        if (combined.length === 0) {
          throw new Error('No valid items found in manifest');
        }

        currentItems = combined;
        currentSource = 'production_manifest';
        currentStatus = 'loaded';

        window.__WORK_DATA_SOURCE = 'production_manifest';
        debugLog('[WORK DATA] source:', 'production_manifest');
        debugLog('[WORK DATA] items:', currentItems);

        window.WORK_VIDEOS = currentItems;
        window.WORK_MOCK_VIDEOS = currentItems;

        notifyListeners();
        return currentItems;
      })
      .catch(function (err) {
        var reason = err.message || String(err);
        console.warn('[WORK DATA] Fallback active (' + targetUrl + '):', reason);
        currentItems = buildCombinedItems(R2_FALLBACK_VIDEOS);
        currentSource = 'r2_fallback';
        currentStatus = 'error';

        window.__WORK_DATA_SOURCE = 'r2_fallback';
        window.__WORK_DATA_FALLBACK_REASON = reason;

        window.WORK_VIDEOS = currentItems;
        window.WORK_MOCK_VIDEOS = currentItems;

        notifyListeners();
        return currentItems;
      });

    return promise;
  }

  window.WorkData = {
    loadVideos: loadVideos,
    getVideos: function () {
      return currentItems;
    },
    getR2Videos: function () {
      return currentR2Items;
    },
    getById: function (id) {
      if (!currentItems || !id) return null;
      for (var i = 0; i < currentItems.length; i++) {
        if (currentItems[i].id === id) return currentItems[i];
      }
      return null;
    },
    getMockVideos: function () {
      return R2_FALLBACK_VIDEOS.map(normalizeItem);
    },
    getSource: function () {
      return currentSource;
    },
    getStatus: function () {
      return currentStatus;
    },
    getManifestUrl: function () {
      return window.WORK_MANIFEST_URL || DEFAULT_MANIFEST_URL;
    },
    parseKey: parseKey,
    ready: function () {
      return initialLoadPromise;
    },
    onUpdate: function (cb) {
      if (typeof cb === 'function') {
        listeners.push(cb);
        if (currentStatus === 'loaded' || currentStatus === 'error') {
          cb(currentItems, currentSource);
        }
      }
    },
  };

  window.WORK_VIDEOS = currentItems;
  window.WORK_MOCK_VIDEOS = currentItems;
  window.parseVideoFilename = parseKey;

  initialLoadPromise = loadVideos();
})();
