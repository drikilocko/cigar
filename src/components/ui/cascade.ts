/**
 * cascade — "the texts follow their block" (web only).
 *
 * When a block appears (a page section via <Reveal>, a pop-up step via <Stagger>, a sheet via
 * <MotionModal>, or a page that has no Reveal at all), its inner pieces — header, rows, tiles,
 * chips, the texts of a card — arrive one after another, a few tens of ms apart.
 *
 * - Web Animations API with a single `offset: 0` keyframe: the piece starts at opacity 0.01 and
 *   10 px lower and settles to ITS OWN style (no fight with dimmed / pressed / transformed
 *   elements, nothing left behind once finished). transform/opacity only → compositor.
 * - Never opacity 0 (LCP stays measurable), nothing below the fold is animated, total stagger
 *   capped (~360 ms) so even a long list never feels slow.
 * - Elements that animate themselves (`data-reveal`, `data-stagger`, `data-cascade="off"`)
 *   are left alone; their siblings still cascade.
 * - prefers-reduced-motion: nothing.
 */
import { slideRemaining } from '@/lib/page-transition';

const web = typeof window !== 'undefined' && typeof document !== 'undefined';
export const reducedMotion = web && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.2,.75,.2,1)';
const INTERACTIVE = new Set(['button', 'link', 'tab', 'switch', 'checkbox', 'radio', 'menuitem', 'option', 'slider']);
const MAX_DEPTH = 3;
const MAX_ITEMS = 16;
const BUDGET_MS = 360;

function own(el: HTMLElement) {
  const d = el.dataset;
  return !!(d.reveal || d.stagger || d.cascade === 'off');
}

function interactive(el: HTMLElement) {
  const role = el.getAttribute('role');
  return (
    (role && INTERACTIVE.has(role)) ||
    el.tagName === 'A' ||
    el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    el.tagName === 'SELECT' ||
    el.tabIndex === 0
  );
}

const textual = (el: HTMLElement) => el.tagName === 'SPAN' || el.getAttribute('dir') === 'auto';

/** vh = Infinity: no fold test (a sheet that is still sliding in from below). */
function collect(root: Element, out: HTMLElement[], depth: number, vh: number) {
  for (const node of Array.from(root.children)) {
    if (out.length >= MAX_ITEMS * 2) return;
    const c = node as HTMLElement;
    if (!(c instanceof HTMLElement) || own(c)) continue;
    const r = c.getBoundingClientRect();
    if (r.width < 6 || r.height < 6) continue; // spacers, hidden, empty
    if (r.top > vh + 40) continue; // below the fold: nothing to show yet
    const cs = getComputedStyle(c);
    if (cs.position === 'sticky' || cs.position === 'fixed') continue;
    if (cs.position === 'absolute' && !c.innerText?.trim()) continue; // glows, backgrounds
    const kids = c.childElementCount;
    // A big pressable (card, hero) still lets its texts follow; small controls are one piece.
    const big = r.width * r.height > 150 * 120;
    const unit = kids === 0 || textual(c) || (interactive(c) && !big) || depth >= MAX_DEPTH;
    if (unit) {
      if (vh === Infinity || r.bottom > -40) out.push(c);
    } else if (kids === 1 || c.querySelector('[data-reveal]')) {
      // a wrapper (or a group holding self-animating cards): look through it
      collect(c, out, kids === 1 ? depth : depth + 1, vh);
    } else {
      collect(c, out, depth + 1, vh);
    }
  }
}

/**
 * Cascade the inner pieces of `root` (not root itself), starting after `delay` ms.
 * `fold` = false inside pop-ups (their position is still animating when this runs).
 */
export function cascade(root: Element | null | undefined, delay = 0, distance = 10, fold = true) {
  if (!web || reducedMotion || !root || typeof (root as HTMLElement).animate !== 'function') return;
  if (slideRemaining() > 0) return; // inside a page slide: the page arrives whole
  const items: HTMLElement[] = [];
  collect(root, items, 0, fold ? window.innerHeight : Infinity);
  if (items.length < 2) return; // a single piece already moves with its block
  const n = Math.min(items.length, MAX_ITEMS);
  const step = Math.max(22, Math.min(55, BUDGET_MS / n));
  items.forEach((el, i) => {
    try {
      el.animate([{ offset: 0, opacity: 0.01, transform: `translateY(${distance}px)` }], {
        duration: 520,
        delay: delay + Math.min(i, MAX_ITEMS - 1) * step,
        easing: EASE,
        fill: 'backwards',
      });
    } catch {
      /* old engine without implicit keyframes: no cascade, content stays visible */
    }
  });
}

/** Mark a DOM node as self-animating so an enclosing cascade skips it. */
export function markOwn(node: unknown, kind: 'reveal' | 'stagger') {
  const el = node as HTMLElement | null;
  if (web && el?.dataset) el.dataset[kind] = '1';
}
