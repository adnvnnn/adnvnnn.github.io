// Skill names (the Home bars and the Profile tiles): when a name does not fit its box, the font gets smaller.

import { qsa } from './util.js';

/**
 * Selector → what to try, in order: stay on `lines` lines and shrink down to `min` px; if that is not enough,
 * move on to the next try. A bar keeps its name on one line. A tile tries one line first (like a bar) and only
 * a name too long even at 12px, such as "Self-Documenting Code", goes to two.
 */
const LABELS = [
  ['.bar__name', [{ lines: 1, min: 10 }]],
  ['.tile__name', [{ lines: 1, min: 12 }, { lines: 2, min: 10 }]],
];

// Measure a whole pass before writing any smaller sizes. This preserves the
// half-pixel steps while sharing each layout across all overflowing labels.
function fitBatch(items) {
  let pending = items.map(({ label, tries }) => {
    label.style.fontSize = '';
    label.style.whiteSpace = 'nowrap';
    const range = document.createRange();
    range.selectNodeContents(label);
    return { label, range, tries, attempt: 0 };
  });
  while (pending.length) {
    pending = pending.filter(item => {
      const { label, range, tries, attempt } = item;
      const style = getComputedStyle(label);
      const room = label.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      if (room <= 0) return false;
      const { lines, min } = tries[attempt];
      if (range.getBoundingClientRect().width <= room + 0.5 && range.getClientRects().length <= lines) return false;
      const size = parseFloat(item.next || style.fontSize);
      if (size > min) {
        item.next = Math.max(min, size - 0.5) + 'px';
        return true;
      }
      item.next = '';
      return ++item.attempt < tries.length;
    });
    for (const { label, next, tries, attempt } of pending) {
      label.style.whiteSpace = tries[attempt].lines === 1 ? 'nowrap' : '';
      label.style.fontSize = next;
    }
  }
}

export function initFitLabels() {
  const items = LABELS.flatMap(([selector, tries]) => qsa(selector).map((label) => ({ label, tries, width: -1 })));
  if (!items.length) return;

  // Each label is only measured again when its box changed width (or the font arrived). A label on a page that
  // is not shown has no width yet and waits for its box to open. The observer already batches a frame's changes
  // and runs before paint, so fitting right inside it never shows an unfitted frame.
  const byBox = new Map(items.map((item) => [item.label.parentElement, item]));

  function fitChanged(list) {
    const changed = [];
    for (const item of list) {
      const width = item.label.parentElement.clientWidth;
      if (width === item.width) continue;
      if (width > 0) changed.push(item);
      item.width = width;
    }
    fitBatch(changed);
  }

  // the box changes size with the window (and from hidden to shown when its page opens)
  const observer = new ResizeObserver((entries) => fitChanged(entries.map(({ target }) => byBox.get(target))));
  for (const { label } of items) observer.observe(label.parentElement);
  document.fonts?.ready.then(() => {
    for (const item of items) item.width = -1;
    fitChanged(items);
  });
}
