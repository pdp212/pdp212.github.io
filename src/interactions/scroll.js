/**
 * src/interactions/scroll.js — Fade-in Observer, Skill Bar Observer, Parallax
 */
(function () {
  'use strict';

  // ── Scroll Fade-In ──
  var fadeObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        fadeObserver.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px 50px 0px', threshold: 0.01 });

  function observeFadeElements() {
    document.querySelectorAll('.fade-in:not(.visible)').forEach(function (elem) {
      fadeObserver.observe(elem);
    });
  }
  window.observeFadeElements = observeFadeElements;
  observeFadeElements();

  // ── Skill Bar Animation ──
  var skillObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('animated');
        skillObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.2 });

  function observeSkillBars() {
    document.querySelectorAll('.skill-fill:not(.animated)').forEach(function (fill) {
      skillObserver.observe(fill);
    });
  }
  window.observeSkillBars = observeSkillBars;
  observeSkillBars();

  // ── Hero Parallax (only active on #home and full motion) ──
  var heroPTicking = false;
  var homeView = null;
  var heroName = null;
  var heroTopBar = null;

  window.addEventListener('scroll', function () {
    if (!homeView) homeView = document.getElementById('page-home');
    if (!homeView || !homeView.classList.contains('active')) return;
    if (typeof prefersReducedMotion === 'function' && prefersReducedMotion()) return;

    if (!heroPTicking) {
      requestAnimationFrame(function () {
        if (!heroName || !heroName.isConnected) heroName = homeView.querySelector('.hero-name');
        if (!heroTopBar || !heroTopBar.isConnected) heroTopBar = homeView.querySelector('.hero-top-bar');
        var sy = window.scrollY;
        if (sy < window.innerHeight) {
          var p = sy * 0.12;
          if (heroName) heroName.style.transform = 'translateY(' + p + 'px)';
          if (heroTopBar) heroTopBar.style.opacity = Math.max(0, 1 - sy / (window.innerHeight * 0.5));
        }
        heroPTicking = false;
      });
      heroPTicking = true;
    }
  }, { passive: true });

})();
