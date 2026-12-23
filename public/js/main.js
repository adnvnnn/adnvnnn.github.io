// Entry point. Everything is progressive enhancement: the page is complete HTML + CSS
// without any of this, and each module only touches markup that the server rendered.

import { initRouter } from './router.js';
import { initProfile } from './profile.js';
import { initProjects } from './projects.js';
import { initContact } from './contact.js';
import { initSound, playSound } from './sound.js';
import { initGlass } from './glass.js';
import { initHireSpin } from './hire-spin.js';
import { bindRowDrag } from './row-drag.js';
import { initFitLabels } from './fit-labels.js';
import { prefersReducedMotion, qs, qsa, toast } from './util.js';

// Suspend only continuous effects. Restore their original timeline on return
// so neighbouring waves stay in phase even after a long horizontal scroll.
function manageLoops() {
  if (!Element.prototype.getAnimations || !window.IntersectionObserver) return;
  const loops = new Set(['liquid-drift', 'liquid-hold', 'dot-pulse', 'hire-spin']);
  const suspended = new Map();
  const nearby = new Set();
  const targets = qsa('.tile__liquid, .dot, .btn--xl.btn--primary');

  function sync(target) {
    if (document.hidden || !nearby.has(target)) {
      if (suspended.has(target)) return;
      const running = target.getAnimations({ subtree: true })
        .filter(a => loops.has(a.animationName) && a.playState === 'running');
      if (!running.length) return;
      suspended.set(target, running.map(a => {
        const start = a.startTime ?? document.timeline.currentTime - a.currentTime;
        a.pause();
        return { a, start };
      }));
      return;
    }
    for (const { a, start } of suspended.get(target) ?? []) {
      if (a.playState === 'paused') a.startTime = start;
    }
    suspended.delete(target);
  }

  // Give fast swipes a head start, including inside the clipped skill tray.
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) nearby.add(target);
      else nearby.delete(target);
      sync(target);
    }
  }, { rootMargin: '96px', scrollMargin: '96px' });
  targets.forEach(target => observer.observe(target));
  document.addEventListener('visibilitychange', () => targets.forEach(sync));
  document.addEventListener('portfolio:page-shown', () => {
    // display:none cancels CSS animations and reopening creates new instances.
    suspended.clear();
    observer.disconnect();
    targets.forEach(target => observer.observe(target));
  });
}

function boot() {
  document.addEventListener('click', (event) => {
    const hint = event.target.closest?.('[data-toast]');
    if (hint) toast(hint.dataset.toast);
  });

  initGlass();
  initHireSpin();
  initSound();
  initProfile();
  initProjects();
  initContact();
  qsa('.page--profile .tiles, .plist__track').forEach(bindRowDrag);
  initFitLabels();
  initRouter({ onNavigate: () => playSound('page') });
  manageLoops();

  // Entrance of the first page (the server renders it fully visible, so this only adds motion).
  const first = qs('.page:not([hidden])');
  if (first && !prefersReducedMotion()) {
    first.classList.add('is-entering');
    setTimeout(() => first.classList.remove('is-entering'), 1800);
  }

  document.documentElement.classList.add('is-ready');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
else boot();
