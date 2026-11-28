import './style.css';
import { ViewportController } from './scene/ViewportController.js';
import { HudController } from './ui/hud.js';

function initApp() {
  const canvas = document.getElementById('viewport-canvas');
  if (!canvas) return;

  let hud = null;
  const viewport = new ViewportController(canvas, (frameState) => {
    if (hud) hud.updateFrame(frameState);
  });

  hud = new HudController(viewport);

  const updateScrollProgress = () => {
    const maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const progress = window.scrollY / maxScroll;
    viewport.setTargetScroll(progress);
  };

  window.addEventListener('scroll', updateScrollProgress, { passive: true });
  updateScrollProgress();

  // Handle initial URL hash anchor if present
  if (window.location.hash) {
    const targetEl = document.querySelector(window.location.hash);
    if (targetEl) {
      setTimeout(() => {
        const top = targetEl.offsetTop;
        window.scrollTo({ top, behavior: 'auto' });
        updateScrollProgress();
      }, 40);
    }
  }

  viewport.start();

  window.addEventListener('beforeunload', () => {
    window.removeEventListener('scroll', updateScrollProgress);
    viewport.dispose();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
