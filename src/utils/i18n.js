/**
 * src/utils/i18n.js — Bilingual EN / VI Localization Utility
 * Default language: EN (matches portfolio tests & international clients).
 * Switcher persists user preference in localStorage ('pdp_lang') and updates
 * all static chrome + dynamic SPA views smoothly.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'pdp_lang';
  var VALID_LANGS = ['en', 'vi'];
  var currentLang = 'en';
  var listeners = [];

  var UI_STRINGS = {
    en: {
      'nav.home': 'Home',
      'nav.work': 'Work',
      'nav.profile': 'Profile',
      'nav.contact': 'Contact',
      'home.eyebrow': 'PORTFOLIO ◆ 2026',
      'home.availability': '● AVAILABLE FOR PROJECTS',
      'home.basedIn': 'BASED IN',
      'home.featuredTitle': 'FEATURED WORK',
      'home.viewAll': 'View All Projects → WORK',
      'home.enterCinema': 'ENTER WORK CINEMA ↗',
      'home.ctaText': 'Explore the complete archive of cinematography, documentary, and motion design projects.',
      'home.openArchive': 'Open Complete Portfolio Archive ↗',
      'work.archiveLabel': '[ PDP ARCHIVE ]',
      'work.reelLabel': '■ CONTINUOUS REEL',
      'work.filterAll': 'ALL',
      'work.filterProduction': 'PRODUCTION',
      'work.filterPost': 'POST-PRODUCTION',
      'work.chipPro': 'PRO',
      'work.chipPost': 'POST',
      'work.youtubeBadge': 'YOUTUBE EMBED ↗',
      'work.gdriveBadge': 'GOOGLE DRIVE ↗',
      'work.back': 'BACK',
      'work.credits': 'CREDITS',
      'work.soundOn': 'SOUND: ON',
      'work.soundOff': 'SOUND: OFF',
      'credits.role': 'ROLE',
      'credits.discipline': 'DISCIPLINE',
      'credits.client': 'CLIENT',
      'credits.partner': 'PARTNER / STUDIO',
      'credits.date': 'DATE',
      'credits.deliverables': 'DELIVERABLES',
      'credits.gear': 'CAMERA & RIG',
      'credits.colorWorkflow': 'COLOR & POST',
      'credits.bts': 'ON-SET DOCUMENTATION',
      'credits.behance': 'View on Behance ↗',
      'credits.youtube': 'Watch on YouTube ↗',
      'credits.gdrive': 'Watch on Google Drive ↗',
      'profile.title': 'Profile',
      'profile.competencies': 'Core Competencies',
      'profile.experience': 'Work Experience',
      'profile.aiEyebrow': 'The Next Layer of Production',
      'profile.aiHeadline1': 'Where Human Craft',
      'profile.aiHeadline2': 'Meets Machine Intelligence',
      'profile.aiBody': 'I integrate Generative AI tools and Workflow Automation directly into the post-production pipeline — not to replace creativity, but to amplify it.',
      'profile.aiPillar1Title': 'AI Workflow Automation',
      'profile.aiPillar1Desc': 'Automate repetitive post-production tasks such as auto-transcription, smart cutting, scene detection, and batch exporting — reducing post-production time by up to 60% while maintaining cinematic quality.',
      'profile.aiPillar2Title': 'Generative AI Tools',
      'profile.aiPillar2Desc': 'Leverage Generative AI models such as Midjourney, Runway, and ElevenLabs for concept art, B-roll generation, and voice synthesis — expanding production capabilities without increasing the budget.',
      'profile.aiPillar3Title': 'Vibe Coding — Python & Manim',
      'profile.aiPillar3Desc': 'Using “Vibe Coding” with the Python Manim library to create mathematically precise motion: data visualization, kinetic typography, and technical motion graphics.',
      'profile.aiQuote': '"Code is just another brush. Logic is just another lens."',
      'contact.title': 'Contact',
      'contact.headline1': "Let's create",
      'contact.headlineEm': 'something',
      'contact.headline3': 'extraordinary.',
      'contact.availability': '● CURRENTLY OPEN FOR PRODUCTION & FREELANCE',
      'contact.subtext': 'Available for event videography, commercial video editing, color grading, and motion design projects.',
      'contact.cta': 'Send Project Inquiry ↗',
      'contact.copyEmail': 'Copy Email',
      'contact.copied': 'Copied',
      'contact.toClipboard': 'to clipboard.',
      'contact.labelEmail': 'Email',
      'contact.labelHotline': 'Hotline',
      'contact.labelLocation': 'Location',
      'contact.footerRights': 'All rights reserved',
      'meta.descPrefix': 'Portfolio of ',
      'meta.descIn': ' in ',
    },
    vi: {
      'nav.home': 'Trang chủ',
      'nav.work': 'Dự án',
      'nav.profile': 'Hồ sơ',
      'nav.contact': 'Liên hệ',
      'home.eyebrow': 'PORTFOLIO ◆ 2026',
      'home.availability': '● SẴN SÀNG NHẬN DỰ ÁN',
      'home.basedIn': 'LÀM VIỆC TẠI',
      'home.featuredTitle': 'DỰ ÁN TIÊU BIỂU',
      'home.viewAll': 'Xem tất cả dự án → DỰ ÁN',
      'home.enterCinema': 'MỞ PHÒNG CHIẾU ↗',
      'home.ctaText': 'Khám phá toàn bộ kho dự án quay phim, sự kiện, hậu kỳ và thiết kế chuyển động.',
      'home.openArchive': 'Mở toàn bộ kho dự án ↗',
      'work.archiveLabel': '[ KHO LƯU TRỮ PDP ]',
      'work.reelLabel': '■ CUỘN PHIM LIÊN TỤC',
      'work.filterAll': 'TẤT CẢ',
      'work.filterProduction': 'SẢN XUẤT',
      'work.filterPost': 'HẬU KỲ',
      'work.chipPro': 'PRO',
      'work.chipPost': 'POST',
      'work.youtubeBadge': 'VIDEO YOUTUBE ↗',
      'work.gdriveBadge': 'GOOGLE DRIVE ↗',
      'work.back': 'ĐÓNG',
      'work.credits': 'THÔNG TIN',
      'work.soundOn': 'ÂM THANH: BẬT',
      'work.soundOff': 'ÂM THANH: TẮT',
      'credits.role': 'VAI TRÒ',
      'credits.discipline': 'HẠNG MỤC',
      'credits.client': 'KHÁCH HÀNG',
      'credits.partner': 'ĐỐI TÁC / STUDIO',
      'credits.date': 'THỜI GIAN',
      'credits.deliverables': 'BÀN GIAO',
      'credits.gear': 'THIẾT BỊ',
      'credits.colorWorkflow': 'MÀU & QUY TRÌNH',
      'credits.bts': 'HÌNH ẢNH HẬU TRƯỜNG',
      'credits.behance': 'Xem trên Behance ↗',
      'credits.youtube': 'Xem trên YouTube ↗',
      'credits.gdrive': 'Xem trên Google Drive ↗',
      'profile.title': 'Hồ sơ',
      'profile.competencies': 'Năng lực cốt lõi',
      'profile.experience': 'Kinh nghiệm làm việc',
      'profile.aiEyebrow': 'Lớp tiếp theo của sản xuất',
      'profile.aiHeadline1': 'Khi tay nghề con người',
      'profile.aiHeadline2': 'Gặp gỡ trí tuệ máy móc',
      'profile.aiBody': 'Tôi tích hợp công cụ Generative AI và tự động hóa quy trình trực tiếp vào hậu kỳ — không phải để thay thế sự sáng tạo, mà để khuếch đại nó.',
      'profile.aiPillar1Title': 'Tự động hóa quy trình bằng AI',
      'profile.aiPillar1Desc': 'Tự động hóa các thao tác lặp lại như phụ đề, cắt thông minh, nhận diện cảnh quay và xuất file hàng loạt — rút ngắn tới 60% thời gian hậu kỳ mà vẫn giữ trọn chất lượng điện ảnh.',
      'profile.aiPillar2Title': 'Công cụ Generative AI',
      'profile.aiPillar2Desc': 'Ứng dụng Midjourney, Runway và ElevenLabs cho concept art, B-roll minh họa và tổng hợp giọng nói — mở rộng khả năng sản xuất mà không đội ngân sách.',
      'profile.aiPillar3Title': 'Vibe Coding — Python & Manim',
      'profile.aiPillar3Desc': 'Sử dụng “Vibe Coding” với thư viện Python Manim để tạo chuyển động chuẩn xác về mặt toán học: trực quan hóa dữ liệu, kinetic typography và motion graphics kỹ thuật.',
      'profile.aiQuote': '"Code chỉ là một cây cọ khác. Logic chỉ là một ống kính khác."',
      'contact.title': 'Liên hệ',
      'contact.headline1': 'Cùng tạo nên',
      'contact.headlineEm': 'điều gì đó',
      'contact.headline3': 'khác biệt.',
      'contact.availability': '● ĐANG MỞ LỊCH NHẬN JOB QUAY DỰNG & FREELANCE',
      'contact.subtext': 'Sẵn sàng đồng hành trong các dự án quay phim sự kiện, quảng cáo, hậu kỳ video tài liệu và thiết kế chuyển động.',
      'contact.cta': 'Gửi yêu cầu hợp tác ↗',
      'contact.copyEmail': 'Sao chép Email',
      'contact.copied': 'Đã sao chép',
      'contact.toClipboard': 'vào bộ nhớ tạm.',
      'contact.labelEmail': 'Email',
      'contact.labelHotline': 'Điện thoại',
      'contact.labelLocation': 'Địa điểm',
      'contact.footerRights': 'Bản quyền thuộc về tác giả',
      'meta.descPrefix': 'Portfolio của ',
      'meta.descIn': ' tại ',
    },
  };

  function detectInitialLang() {
    try {
      var params = new URLSearchParams(window.location.search || '');
      var urlLang = (params.get('lang') || '').toLowerCase();
      if (VALID_LANGS.indexOf(urlLang) !== -1) {
        return urlLang;
      }
    } catch (e) {}
    try {
      var stored = (localStorage.getItem(STORAGE_KEY) || '').toLowerCase();
      if (VALID_LANGS.indexOf(stored) !== -1) {
        return stored;
      }
    } catch (e) {}
    return 'en';
  }

  function getLang() {
    return currentLang;
  }

  function t(key, fallback) {
    var dict = UI_STRINGS[currentLang] || UI_STRINGS.en;
    if (Object.prototype.hasOwnProperty.call(dict, key)) {
      return dict[key];
    }
    if (Object.prototype.hasOwnProperty.call(UI_STRINGS.en, key)) {
      return UI_STRINGS.en[key];
    }
    return fallback !== undefined ? fallback : key;
  }

  function pick(obj, field, fallback) {
    if (!obj) return fallback !== undefined ? fallback : '';
    if (currentLang === 'vi') {
      if (obj.vi && obj.vi[field] !== undefined && obj.vi[field] !== null && obj.vi[field] !== '') {
        return obj.vi[field];
      }
      var viKey = field + '_vi';
      if (obj[viKey] !== undefined && obj[viKey] !== null && obj[viKey] !== '') {
        return obj[viKey];
      }
    }
    if (obj[field] !== undefined && obj[field] !== null) {
      return obj[field];
    }
    return fallback !== undefined ? fallback : '';
  }

  function updateStaticChrome() {
    document.documentElement.setAttribute('lang', currentLang);

    // Navbar & mobile links
    document.querySelectorAll('[data-i18n]').forEach(function (node) {
      var key = node.getAttribute('data-i18n');
      if (key) node.textContent = t(key);
    });

    // Switcher active state
    document.querySelectorAll('.lang-btn').forEach(function (btn) {
      var lang = btn.getAttribute('data-lang');
      var active = lang === currentLang;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    // Fullscreen overlay controls
    var backText = document.querySelector('#cinemaBackBtn .cinema-back-text');
    if (backText) backText.textContent = t('work.back');
    var infoBtn = document.getElementById('cinemaInfoBtn');
    if (infoBtn) infoBtn.textContent = t('work.credits');
    var muteBtn = document.getElementById('cinemaMuteBtn');
    if (muteBtn) {
      var isMuted = muteBtn.getAttribute('aria-pressed') === 'true';
      muteBtn.textContent = isMuted ? t('work.soundOff') : t('work.soundOn');
    }
  }

  function notify() {
    listeners.forEach(function (cb) {
      try { cb(currentLang); } catch (e) {}
    });
  }

  function rerenderViews(options) {
    var preserveView = !!(options && options.preserveView);
    var savedScroll = window.scrollY;
    var activeView = document.querySelector('.page-view.active');

    if (preserveView && activeView) {
      activeView.classList.remove('enter-home', 'enter-profile', 'enter-contact');
    }

    updateStaticChrome();
    if (typeof renderMeta === 'function') renderMeta();
    if (typeof renderHomePage === 'function') renderHomePage();
    if (typeof renderProfilePage === 'function') renderProfilePage();
    if (typeof renderContactPage === 'function') renderContactPage();
    if (window.WorkCinema && typeof window.WorkCinema.refreshLanguage === 'function') {
      window.WorkCinema.refreshLanguage();
    }
    if (typeof window.observeFadeElements === 'function') {
      window.observeFadeElements();
    }
    // Re-trigger skill bar fills immediately so switching EN/VI never hides bars
    var activeProfile = document.getElementById('page-profile');
    if (activeProfile && activeProfile.classList.contains('active')) {
      activeProfile.querySelectorAll('.skill-fill').forEach(function (fill) {
        var lvl = fill.style.getPropertyValue('--fill');
        fill.classList.add('animated');
        if (lvl) fill.style.width = lvl;
      });
    }
    // Make newly rendered fade-in elements visible on the active view immediately
    document.querySelectorAll('.page-view.active .fade-in').forEach(function (node) {
      node.classList.add('visible');
    });

    if (preserveView) {
      try {
        window.scrollTo({ top: savedScroll, behavior: 'instant' });
      } catch (e) {
        window.scrollTo(0, savedScroll);
      }
    }
  }

  function setLang(lang) {
    var next = (lang || '').toLowerCase();
    if (VALID_LANGS.indexOf(next) === -1 || next === currentLang) return;
    currentLang = next;
    try {
      localStorage.setItem(STORAGE_KEY, currentLang);
    } catch (e) {}
    rerenderViews({ preserveView: true });
    notify();
  }

  function bindSwitchers() {
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('.lang-btn');
      if (!btn) return;
      var targetLang = btn.getAttribute('data-lang');
      if (targetLang) {
        e.preventDefault();
        setLang(targetLang);
      }
    });
  }

  function init() {
    currentLang = detectInitialLang();
    updateStaticChrome();
    bindSwitchers();
  }

  window.I18n = {
    init: init,
    getLang: getLang,
    setLang: setLang,
    t: t,
    pick: pick,
    updateStaticChrome: updateStaticChrome,
    rerenderViews: rerenderViews,
    onChange: function (cb) {
      if (typeof cb === 'function') listeners.push(cb);
    },
  };
})();
