/**
 * src/interactions/cursor.js — Cursor Glow Effect
 */
(function () {
  'use strict';

  // Skip on touch devices or reduced motion preference
  if ('ontouchstart' in window) return;
  if (typeof prefersReducedMotion === 'function' && prefersReducedMotion()) return;

  var glow = document.createElement('div');
  glow.setAttribute('aria-hidden', 'true');
  glow.style.cssText = [
    'position:fixed', 'left:0', 'top:0', 'width:400px', 'height:400px', 'border-radius:50%',
    'background:radial-gradient(circle, rgba(197,168,128,0.04) 0%, transparent 70%)',
    'pointer-events:none', 'z-index:0',
    'transform:translate3d(50vw,50vh,0) translate(-50%,-50%)',
    'transition:transform 0.25s ease-out',
    'will-change:transform',
  ].join(';');
  document.body.appendChild(glow);

  var glowTicking = false;
  document.addEventListener('mousemove', function (e) {
    if (!glowTicking) {
      var clientX = e.clientX;
      var clientY = e.clientY;
      requestAnimationFrame(function () {
        glow.style.transform = 'translate3d(' + clientX + 'px,' + clientY + 'px,0) translate(-50%,-50%)';
        glowTicking = false;
      });
      glowTicking = true;
    }
  }, { passive: true });
})();
