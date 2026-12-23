import { metadata } from './seo.js';
// Client-side navigation between the four pages.
//
// The server already renders every page and marks one as visible, so deep links, reloads
// and crawlers work without JavaScript. This module only swaps visibility with a transition,
// keeps the URL in sync (History API) and moves the sliding pill in the navigation.

import { qs, qsa, prefersReducedMotion, wait, debounce } from './util.js';

export function initRouter({ onNavigate } = {}) {
  const app = qs('.app');
  const nav = qs('.nav');
  const pill = qs('.nav__pill');
  const links = qsa('.nav__link');
  const pages = new Map(qsa('.page').map((section) => [section.dataset.page, section]));
  if (!app || !nav || pages.size === 0) return { go() {} };

  const config = JSON.parse(qs('#seo-config').textContent);
  const projects = JSON.parse(qs('#projects-data').textContent);
  function updateHead(page, project) {
    const head = metadata(config, projects, page, project);
    document.title = head.title;
    const nodes = [];
    function add(tag, attrs) {
      const node = document.createElement(tag);
      node.dataset.seo = '';
      for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
      nodes.push(node);
      return node;
    }
    for (const link of head.links) add('link', link);
    for (const meta of head.meta) add('meta', meta);
    add('script', { type: 'application/ld+json' }).textContent = JSON.stringify(head.graph);
    qsa('head [data-seo]').forEach(node => node.remove());
    document.head.append(...nodes);
  }
  const hrefs = new Map(links.map((link) => [link.dataset.page, link.getAttribute('href')]));
  let current = app.dataset.page;
  let selected = qs('.pcard[aria-current="page"]')?.dataset.project;
  let leaving = null;

  /* ----- sliding pill ----------------------------------------------------------------- */
  function placePill({ animate = true } = {}) {
    const active = links.find((link) => link.dataset.page === current);
    if (!active || !pill) return;
    const box = active.getBoundingClientRect();
    const origin = nav.getBoundingClientRect();
    if (!animate) pill.style.transition = 'none';
    pill.style.setProperty('--pill-x', `${box.left - origin.left}px`);
    pill.style.setProperty('--pill-y', `${box.top - origin.top}px`);
    pill.style.setProperty('--pill-w', `${box.width}px`);
    pill.style.setProperty('--pill-h', `${box.height}px`);
    pill.style.setProperty('--pill-o', '1');
    if (!animate) {
      void pill.offsetWidth; // flush so the next change animates
      pill.style.transition = '';
    }
  }

  function setActiveLink(page) {
    for (const link of links) {
      const active = link.dataset.page === page;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    app.dataset.page = page;
  }

  /* ----- page swap ---------------------------------------------------------------------- */
  async function swap(fromPage, toPage) {
    const from = pages.get(fromPage);
    const to = pages.get(toPage);
    if (!from || !to || from === to) return;

    leaving = from;
    from.classList.remove('is-entering');

    if (!prefersReducedMotion()) {
      from.classList.add('is-leaving');
      await wait(200);
    }
    if (leaving !== from) return; // a newer navigation took over

    from.classList.remove('is-leaving');
    from.hidden = true;
    from.inert = true;

    to.hidden = false;
    to.inert = false;
    document.dispatchEvent(new CustomEvent('portfolio:page-shown'));
    if (!prefersReducedMotion()) {
      to.classList.add('is-entering');
      to.addEventListener('animationend', function done(event) {
        if (event.target !== to) return;
        to.classList.remove('is-entering');
        to.removeEventListener('animationend', done);
      });
      // the grow animation outlives page-in; clean up after the longest one
      setTimeout(() => to.classList.remove('is-entering'), 1800);
    }
  }

  async function go(page, { push = true, project } = {}) {
    if (!pages.has(page)) return;
    const previous = current;
    if (previous === page && selected === project) return;
    selected = project;
    const suffix = project ? project + '/' : '';
    qs('.language').href = links.find(link => link.dataset.page === page).dataset.alternate + suffix;
    if (push) {
      let row;
      if (previous === 'projects') {
        row = {
          left: qs('.plist__track').scrollLeft,
          filter: qs('.chip.is-active')?.dataset.filter,
        };
        history.replaceState({ ...history.state, row }, '');
      }
      history.pushState({ page, project, row: page === 'projects' ? row : undefined }, '', hrefs.get(page) + suffix);
    }
    updateHead(page, project);
    if (page === 'projects') {
      qs('#projects-title').textContent = projects.find(item => item.id === project)?.title ?? config.sections.projects.label;
      document.dispatchEvent(new CustomEvent('portfolio:select-project', { detail: { id: project } }));
      if (previous === page) document.dispatchEvent(new CustomEvent('portfolio:page-shown'));
    }

    if (page !== previous) {
      current = page;
      setActiveLink(page);
      placePill();
      onNavigate?.(page, previous);
      await swap(previous, page);
      window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
      qs('h1', pages.get(page))?.setAttribute('tabindex', '-1');
      qs('h1', pages.get(page))?.focus({ preventScroll: true });
    }

  }

  /* ----- wiring --------------------------------------------------------------------------- */
  document.addEventListener('click', (event) => {
    const link = event.target.closest?.('a[data-page]');
    if (!link || event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const page = link.dataset.page;
    if (!pages.has(page)) return;
    event.preventDefault();
    go(page, { project: link.dataset.project });
  });

  window.addEventListener('popstate', ({ state }) => {
    if (state?.page) go(state.page, { push: false, project: state.project });
  });

  const refit = debounce(() => placePill({ animate: false }), 60);
  new ResizeObserver(refit).observe(nav);
  addEventListener('resize', refit);
  document.fonts?.ready.then(() => placePill({ animate: false }));
  placePill({ animate: false });

  history.replaceState({ ...history.state, page: current, project: selected }, '', location.href);

  return { go, get current() { return current; } };
}
