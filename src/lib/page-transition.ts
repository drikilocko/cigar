import { use, useEffect, useLayoutEffect } from 'react';
import { Platform } from 'react-native';
import { router } from 'expo-router';
import { useRouteNode, type RouteNode } from 'expo-router/build/Route';
import { createImperativeRouter } from 'expo-router/build/global-state/router';
import { RoutingQueueApiContext, type RoutingQueueApi } from 'expo-router/build/global-state/routingQueueContext';

import { isMorphing } from '@/lib/hero-morph';

/**
 * Global directional "push" page transition (web), iOS-style.
 *
 * Every navigation in Expo Router (router.push/replace/back/navigate, <Link>, TabTrigger,
 * browser back/forward) goes through ONE routing queue (`enqueue`). We wrap it: the intent is
 * applied inside `document.startViewTransition`, so the browser snapshots the old page first,
 * then we wait for the new route to render (pathname change, its blocks on screen, DOM quiet,
 * on-screen pictures decoded; capped) and the CSS below slides the two snapshots:
 *   forward : old page → -30 % (scale .97, dimmed), new page ← from the right
 *   back    : old page → off to the right (on top), new page ← from -30 %
 * Direction: back intents (Retour / GO_BACK / POP / browser back to the previous page) = back;
 * between tab roots it follows the tab order (Accueil · Cigares · Journal: to the right =
 * forward); leaving a page for a tab root = back; anything else = forward. Same tab → nothing.
 * Tab ↔ tab: the tab bar gets its own view-transition-name so it stays put;
 * page ↔ tab root: they belong to their page and slide with it (like iOS). The desktop
 * sidebar is always static.
 * Skipped: modals/sheets (own motion), hero morph and swipe-back (they already move the page),
 * prefers-reduced-motion and browsers without the API (Firefox) → instant swap as before.
 * Native: the root Stack keeps the platform push (slide_from_right); tabs switch instantly.
 */

type Dir = 'fwd' | 'back' | 'none';
type Intent = Parameters<RoutingQueueApi['enqueue']>[0];

const web = Platform.OS === 'web' && typeof window !== 'undefined' && typeof document !== 'undefined';
const DUR = 360;
const TABS = ['/', '/cigares', '/journal'];
const MODALS = /^\/(add|item\/new|log\/new|humidor\/new|onboarding)(\/|$|\?)/;
const BACK_ACTIONS = new Set(['GO_BACK', 'POP', 'POP_TO_TOP']);

// No space before `::view-transition-*`: those pseudos hang off <html> itself, and Safari does not
// match `html[data-pt] ::view-…` (it then kept the UA `plus-lighter` blend → a bright band where the
// two pages overlap). `::view-transition` gets the app black so nothing uncovered ever shows white.
// Tab bar / sidebar never move: no group animation (the UA one ticks width/height on the main
// thread every frame) and no cross-fade — the live new bar is shown as is.
const CSS = `
::view-transition-group(root){animation:none}
::view-transition{background:#000}
html[data-pt]::view-transition-old(root),html[data-pt]::view-transition-new(root){animation-duration:${DUR}ms;animation-timing-function:cubic-bezier(.2,.8,.2,1);animation-fill-mode:both;mix-blend-mode:normal}
html[data-pt=fwd]::view-transition-old(root){animation-name:pt-out-left}
html[data-pt=fwd]::view-transition-new(root){animation-name:pt-in-right}
html[data-pt=back]::view-transition-old(root){animation-name:pt-out-right;z-index:1}
html[data-pt=back]::view-transition-new(root){animation-name:pt-in-left}
html[data-pt=none]::view-transition-old(root),html[data-pt=none]::view-transition-new(root){animation:none}
html[data-pt=none]::view-transition-old(root){display:none}
@keyframes pt-out-left{to{transform:translate3d(-30%,0,0);opacity:.5}}
@keyframes pt-in-right{from{transform:translate3d(100%,0,0)}}
@keyframes pt-out-right{to{transform:translate3d(100%,0,0)}}
@keyframes pt-in-left{from{transform:translate3d(-30%,0,0);opacity:.5}}
html[data-pt-bars] #pt-tabbar{view-transition-name:pt-tabbar}
#pt-sidebar{view-transition-name:pt-sidebar}
::view-transition-group(pt-tabbar),::view-transition-group(pt-sidebar){animation:none;z-index:2}
::view-transition-old(pt-tabbar),::view-transition-old(pt-sidebar){display:none}
::view-transition-new(pt-tabbar),::view-transition-new(pt-sidebar){animation:none}
`;

const path = () => window.location.pathname;
const isTab = (p: string) => TABS.includes(p);

/** Page blocks (<Reveal>) currently laid out on screen. (elementFromPoint is useless here: during
 * a view transition it always returns <html>.) */
function visibleBlocks() {
  const out = new Set<Element>();
  for (const el of Array.from(document.querySelectorAll('[data-reveal]'))) {
    if (!el.getClientRects().length) continue;
    const r = el.getBoundingClientRect();
    if (r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth) out.add(el);
  }
  return out;
}
/** Resolves once a block that was not on screen before shows up (the new page has mounted). */
async function newContent(before: Set<Element>, cap: number) {
  const t0 = performance.now();
  while (performance.now() - t0 < cap) {
    for (const el of visibleBlocks()) if (!before.has(el)) return;
    await wait(8);
  }
}
/** Resolves once no DOM mutation happened for `quiet` ms (or after `cap` ms). */
function domQuiet(quiet: number, cap: number) {
  return new Promise<void>((resolve) => {
    const t0 = performance.now();
    let last = t0;
    const mo = new MutationObserver(() => (last = performance.now()));
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
    const check = () => {
      const now = performance.now();
      if (now - last >= quiet || now - t0 >= cap) {
        mo.disconnect();
        resolve();
      } else setTimeout(check, 8);
    };
    setTimeout(check, quiet);
  });
}
/** On-screen pictures of the arriving page: lazy ones in a page that was hidden have not even
 * started loading. Kick them and wait until decoded (or `cap` ms). */
function imagesReady(cap: number) {
  const pending: Promise<unknown>[] = [];
  for (const img of Array.from(document.images)) {
    if (img.complete || !img.getClientRects().length) continue;
    const r = img.getBoundingClientRect();
    if (r.bottom <= 0 || r.top >= window.innerHeight || r.right <= 0 || r.left >= window.innerWidth) continue;
    img.loading = 'eager';
    pending.push(img.decode().catch(() => {}));
  }
  return pending.length ? Promise.race([Promise.all(pending), wait(cap)]) : Promise.resolve();
}
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
let running = false;
let slideUntil = 0;
/** ms left before the current page slide settles (0 when idle). Reveals start after it. */
export function slideRemaining() {
  return web ? Math.max(0, slideUntil - performance.now()) : 0;
}
/** Paths visited, newest last: browser back/forward → back when it returns to the previous one. */
const trail: string[] = [];
/** Tap on the tab that is already selected → no transition. */
let sameTabTap = 0;
/** Last browser back/forward returned to the previous page. */
let popBack = false;
/** Path shown before the last browser back/forward (location has already changed then). */
let popFrom = '';

function direction(intent: Intent, from: string, to: string): Dir {
  if (from === to) return 'none';
  if (isTab(from) && isTab(to)) return TABS.indexOf(to) > TABS.indexOf(from) ? 'fwd' : 'back';
  if (intent.type === 'ACTION' && BACK_ACTIONS.has(intent.payload.action.type)) return 'back';
  if (intent.type === 'NAVIGATE_TO_HREF' && intent.payload.options?.event === 'POP_TO') return 'back';
  if (intent.type === 'BROWSER_HISTORY_CHANGED') return popBack ? 'back' : 'fwd';
  if (isTab(to) && !isTab(from)) return 'back';
  return 'fwd';
}

/** Should this intent get a page slide? (decided before anything changes) */
function eligible(intent: Intent) {
  if (running || !('startViewTransition' in document)) return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  if (document.visibilityState !== 'visible') return false;
  if (isMorphing()) return false;
  // Swipe-back already slid the page out (it moves #root by hand).
  const root = document.getElementById('root');
  if (root?.style.transform) return false;
  if (MODALS.test(path())) return false; // closing a sheet: its own motion
  switch (intent.type) {
    case 'NAVIGATE_TO_HREF':
      if (intent.payload.options?.event === 'PRELOAD') return false;
      return !MODALS.test(intent.payload.href);
    case 'ACTION':
      return BACK_ACTIONS.has(intent.payload.action.type);
    case 'COMPUTED_ACTION':
      return Date.now() - sameTabTap > 400;
    case 'BROWSER_HISTORY_CHANGED':
      return !MODALS.test(intent.payload.path);
    default:
      return false;
  }
}

function run(orig: RoutingQueueApi['enqueue'], intent: Intent) {
  if (!eligible(intent)) return orig(intent);
  running = true;
  slideUntil = performance.now() + DUR + 120; // refined once the direction is known
  const pop = intent.type === 'BROWSER_HISTORY_CHANGED';
  const from = pop ? popFrom : path();
  const html = document.documentElement;
  html.dataset.pt = 'none';
  // Both pages carry the phone tab bar → keep it static.
  const target = intent.type === 'NAVIGATE_TO_HREF' ? intent.payload.href.split('?')[0] : intent.type === 'BROWSER_HISTORY_CHANGED' ? path() : '';
  if (isTab(from) && (intent.type === 'COMPUTED_ACTION' || isTab(target))) html.dataset.ptBars = '1';
  // Measured in the callback, not here: right after the old page's capture, layout is clean so
  // this costs nothing, whereas in the tap handler it forced a full style + layout pass
  // (~170 ms on a low-end phone) before the transition could even start.
  let before = new Set<Element>();
  const vt = (document as Document & { startViewTransition: (cb: () => Promise<void>) => { finished: Promise<void> } }).startViewTransition(async () => {
    before = visibleBlocks();
    orig(intent);
    const t0 = performance.now();
    // Rendering is frozen while this callback runs: poll fast (4 ms), never in 34 ms ticks,
    // or the freeze becomes a visible ~200 ms hitch before the slide.
    while (!pop && path() === from && performance.now() - t0 < 600) await wait(4);
    const to = path();
    // The arriving screen may still be mounting (first visit, lazy tab, route chunk): wait
    // until the DOM goes quiet so the slide carries the real page, never a black one.
    if (to !== from || pop) {
      await newContent(before, 600);
      // Blocks of the arriving page that are on screen show up now (they slide in with the
      // page, not black then popping in at the end), then one quiet window covers both the
      // page's last renders and that re-render; on-screen pictures get a short head start so
      // they don't cross-fade in once the page has landed.
      if (to !== from) window.dispatchEvent(new Event('vitola:slide-in'));
      await Promise.all([domQuiet(16, 250), imagesReady(140)]);
    }
    html.dataset.pt = direction(intent, from, to);
    // Content reveals wait for the slide (one moving layer at a time = no dropped frames).
    slideUntil = html.dataset.pt === 'none' ? 0 : performance.now() + DUR;
  });
  const done = () => {
    running = false;
    delete html.dataset.pt;
    delete html.dataset.ptBars;
  };
  vt.finished.then(done, done);
}

function install(api: RoutingQueueApi) {
  const a = api as RoutingQueueApi & { __pt?: true };
  if (a.__pt) return;
  const orig = api.enqueue;
  a.enqueue = (intent) => run(orig, intent);
  a.__pt = true;
}

if (web) {
  const style = document.createElement('style');
  style.id = 'page-transition';
  style.textContent = CSS;
  document.head.append(style);
  document.addEventListener(
    'click',
    (e) => {
      const tab = (e.target as Element | null)?.closest?.('[role="tab"]');
      if (tab?.getAttribute('aria-selected') === 'true') sameTabTap = Date.now();
    },
    true,
  );
  const record = () => {
    const p = path();
    if (trail[trail.length - 2] === p) trail.pop();
    else if (trail[trail.length - 1] !== p) trail.push(p);
    if (trail.length > 50) trail.shift();
  };
  for (const m of ['pushState', 'replaceState'] as const) {
    const orig = history[m].bind(history);
    history[m] = ((...args: Parameters<History['pushState']>) => {
      orig(...args);
      if (m === 'replaceState') trail.pop();
      record();
    }) as History['pushState'];
  }
  window.addEventListener('popstate', () => {
    popFrom = trail[trail.length - 1] ?? '';
    popBack = trail[trail.length - 2] === path();
    record();
  });
  record();
}

/**
 * Production web splits every route into its own chunk (app.json asyncRoutes). A route opened
 * for the first time then suspends: chunk download + React's 300 ms Suspense reveal throttle →
 * the tap freezes ~350 ms before the slide (or the slide carries an empty page). Once the app
 * is idle, load every route chunk, one at a time: `loadRoute()` then returns the module
 * synchronously and the screen renders on the first pass.
 */
function warmRoutes(root: RouteNode) {
  const queue: RouteNode[] = [];
  const walk = (n: RouteNode) => {
    if (n.type === 'route' || n.type === 'layout') queue.push(n);
    n.children?.forEach(walk);
  };
  walk(root);
  const idle = (cb: () => void) => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(cb, { timeout: 1000 });
    else setTimeout(cb, 30);
  };
  const next = () => {
    const n = queue.shift();
    if (!n) return;
    try {
      const r = n.loadRoute() as unknown;
      if (r && typeof (r as Promise<unknown>).then === 'function') (r as Promise<unknown>).then(() => idle(next), () => idle(next));
      else idle(next);
    } catch {
      idle(next);
    }
  };
  setTimeout(() => idle(next), 2000);
}
let warmed = false;

/**
 * Call once in the root layout (before any early return). Web: routes every navigation
 * through the push transition. Native: no-op (the Stack's platform animation is used).
 */
export function usePageTransitions() {
  const api = use(RoutingQueueApiContext);
  const node = useRouteNode();
  if (web && api) install(api);
  useEffect(() => {
    if (!web || !node || warmed) return;
    warmed = true;
    warmRoutes(node);
  }, [node]);
  useLayoutEffect(() => {
    // The imperative `router` was bound to the original enqueue before we wrapped it.
    if (web && api) Object.assign(router, createImperativeRouter(api.enqueue, api.setTransitionMode));
  }, [api]);
}
