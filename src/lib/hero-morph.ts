/**
 * Card → hero "morph" (web only; native keeps its stack slide).
 *
 * One progress value p (0 = card, 1 = hero) drives everything, eased with a fast start and a
 * long damped tail. A fixed overlay (outside React, transform / opacity only — compositor)
 * shows the card's own <img> (already decoded) and interpolates:
 *  - the clip rect (card rect → hero rect) as a scaled overflow box (its content counter-scaled),
 *    and the corner radius (card radius → 0),
 *  - the image rect (card "cover" crop → hero "cover" crop, uniform scale) + a slight zoom hump,
 *  - the shading (card bottom fade → hero top / bottom shades).
 * Meanwhile the list stays visible underneath and the detail page fades in over it.
 *
 * Flow:
 *  - CigarCard calls `captureMorph(imgEl)` right before its onPress (navigation).
 *  - CinemaHero calls `useHeroMorph(ref)`: if a capture is fresh when the hero mounts, the
 *    overlay is laid on the card BEFORE the first paint, then grows into the hero.
 *  - HeroBack wraps its handler with `closeMorph(navigate)` (also Escape, and swipe-back via
 *    `swipeMorphBack`): scroll to top, shrink back into the card, then navigate.
 * No capture (deep link / reload, fallback art, reduced motion, native) → plain navigation.
 */
import { useEffect, useLayoutEffect, type RefObject } from 'react';
import { Platform } from 'react-native';

import { colors } from '@/theme';

type Rect = { x: number; y: number; w: number; h: number };
type Origin = { card: HTMLElement; src: string; nw: number; nh: number; radius: number };
type Pending = Origin & { rect: Rect; t: number };

const web = Platform.OS === 'web' && typeof window !== 'undefined' && typeof document !== 'undefined';
const OPEN_MS = 520;
const CLOSE_MS = 480;
/** Hard stop: whatever happens, the overlay never outlives this (never leaves the page locked). */
const SAFETY_MS = 3200;

let pending: Pending | null = null;
let busy = false;
/** Heroes opened from a card → where they came from. */
const origins = new WeakMap<HTMLElement, Origin>();
/** Mounted heroes, in mount order (the visible one is the last visible). */
const heroes: HTMLElement[] = [];
/** Image blocks of every mounted product card (their parent is the card root). */
const cards = new Set<HTMLElement>();

const reduced = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** ≈ cubic-bezier(.2,.7,.2,1): fast start, long damped ease-out. */
const easeOut = (t: number) => 1 - Math.pow(1 - t, 4);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const lerpRect = (a: Rect, b: Rect, p: number): Rect => ({ x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), w: lerp(a.w, b.w, p), h: lerp(a.h, b.h, p) });
const toRect = (r: DOMRect): Rect => ({ x: r.left, y: r.top, w: r.width, h: r.height });
const raf = () => new Promise<number>((r) => requestAnimationFrame(r));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Image box for object-fit: cover (centered) of an nw×nh image in `box`. */
function cover(nw: number, nh: number, box: Rect): Rect {
  const s = Math.max(box.w / nw, box.h / nh);
  const w = nw * s;
  const h = nh * s;
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
}

function visible(el: HTMLElement) {
  return el.isConnected && el.getClientRects().length > 0;
}

/**
 * Runs `frame(p, ms)` with p eased 0 → 1 over `dur` ms. Frame-based like a per-frame lerp: a
 * long frame (the detail page rendering) advances at most 34 ms, so the motion pauses
 * instead of jumping ahead.
 */
async function tween(dur: number, frame: (p: number, ms: number) => void, ease = easeOut) {
  let last = await raf();
  let ms = 0;
  for (;;) {
    const now = await raf();
    ms += Math.min(34, now - last);
    last = now;
    const t = clamp(ms / dur);
    frame(ease(t), ms);
    if (t >= 1) return;
  }
}

const PROPS = ['transform', 'opacity', 'border-radius'] as const;
const KEY = { transform: 'transform', opacity: 'opacity', 'border-radius': 'borderRadius' } as const;
/** Animations of the morph in flight (cancelled by a safety finish). */
let running: Animation[] = [];

/**
 * Same as `tween`, but played by the browser (Web Animations): `frame` is sampled ahead of time
 * into keyframes for `els` (transform / opacity; border-radius apart), then the motion runs off the
 * main thread's per-frame work — a long frame (the detail page mounting) no longer stalls or
 * jerks the morph. The final frame stays as inline style, so nothing jumps when it ends.
 * `tick` (optional) still runs each frame for cheap bookkeeping (keep the list painted).
 */
async function play(dur: number, els: HTMLElement[], frame: (p: number, ms: number) => void, ease = easeOut, tick?: () => void) {
  const N = 30;
  // One animation per property: transform / opacity stay on the compositor even when another
  // property of the same element (border-radius) can't.
  const kfs = els.map(() => PROPS.map(() => [] as Keyframe[]));
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    frame(ease(t), t * dur);
    els.forEach((el, k) =>
      PROPS.forEach((pr, j) => {
        const v = el.style.getPropertyValue(pr);
        if (v) kfs[k][j].push({ offset: t, [KEY[pr]]: v });
      }),
    );
  }
  const anims: Animation[] = [];
  els.forEach((el, k) =>
    kfs[k].forEach((f) => {
      if (f.length < 2 || f.every((x) => x[Object.keys(x)[1]] === f[0][Object.keys(f[0])[1]])) return; // static
      try {
        anims.push(el.animate(f, { duration: dur, easing: 'linear' }));
      } catch {
        /* engine without WAAPI: the final inline state is already applied */
      }
    }),
  );
  running.push(...anims);
  let live = true;
  if (tick) {
    const loop = () => {
      if (!live) return;
      tick();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  await Promise.all(anims.map((a) => a.finished.catch(() => {})));
  live = false;
  running = running.filter((a) => !anims.includes(a));
}
const cancelRunning = () => {
  running.forEach((a) => a.cancel());
  running = [];
};

/** Saves inline style props and gives a restore(). */
function stash(el: HTMLElement, props: string[]) {
  const old = props.map((k) => [k, el.style.getPropertyValue(k), el.style.getPropertyPriority(k)] as const);
  return () => old.forEach(([k, v, pr]) => (v ? el.style.setProperty(k, v, pr) : el.style.removeProperty(k)));
}

/**
 * The list screen is display:none while the detail screen is on top. During the morph we keep
 * it painted under the detail screen (crossfade). Returns the detail screen element, and
 * `hold()` to call each frame (re-applies if the navigator hides it meanwhile) / `release()`.
 */
function underlay(card: HTMLElement, hero: HTMLElement) {
  let ca: HTMLElement | null = hero.parentElement;
  while (ca && !ca.contains(card)) ca = ca.parentElement;
  if (!ca || !card.isConnected) return null;
  let screen: HTMLElement = hero;
  while (screen.parentElement && screen.parentElement !== ca) screen = screen.parentElement;
  const path: HTMLElement[] = [];
  for (let n: HTMLElement | null = card; n && n !== ca; n = n.parentElement) path.push(n);
  const forced = new Set<HTMLElement>();
  const hold = () => {
    for (const n of path)
      if (n.style.display === 'none') {
        n.style.display = 'flex';
        forced.add(n);
      }
  };
  /** `hidden`: put back the navigator's display:none (the detail screen stays on top). */
  const release = (hidden: boolean) => {
    if (hidden) forced.forEach((n) => (n.style.display = 'none'));
    forced.clear();
  };
  return { screen, hold, release };
}

type Overlay = ReturnType<typeof makeOverlay>;

function makeOverlay(o: Origin, hero: Rect) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const root = document.createElement('div');
  root.setAttribute('aria-hidden', 'true');
  root.dataset.heroMorph = '';
  // Catches every tap / wheel / touch while morphing (interactions locked).
  Object.assign(root.style, { position: 'fixed', inset: '0', zIndex: '2147483000', pointerEvents: 'auto', touchAction: 'none', contain: 'strict' });
  // Clip = an overflow box at the hero rect, scaled down onto the card; `inner` undoes that
  // scale so the photo / shades keep their viewport coordinates. Transforms only (compositor).
  const clip = document.createElement('div');
  Object.assign(clip.style, {
    position: 'absolute',
    left: hero.x + 'px',
    top: hero.y + 'px',
    width: hero.w + 'px',
    height: hero.h + 'px',
    overflow: 'hidden',
    transformOrigin: '0 0',
    willChange: 'transform',
  });
  const inner = document.createElement('div');
  Object.assign(inner.style, {
    position: 'absolute',
    left: -hero.x + 'px',
    top: -hero.y + 'px',
    width: vw + 'px',
    height: vh + 'px',
    transformOrigin: `${hero.x}px ${hero.y}px`,
    willChange: 'transform',
  });
  const img = document.createElement('img');
  img.src = o.src;
  img.decoding = 'sync';
  img.draggable = false;
  const ih = cover(o.nw, o.nh, hero);
  Object.assign(img.style, {
    position: 'absolute',
    left: ih.x + 'px',
    top: ih.y + 'px',
    width: ih.w + 'px',
    height: ih.h + 'px',
    maxWidth: 'none',
    transformOrigin: '0 0',
    willChange: 'transform',
  });
  const bg = colors.bg;
  const shade = (gradient: string) => {
    const d = document.createElement('div');
    Object.assign(d.style, {
      position: 'absolute',
      left: hero.x + 'px',
      top: hero.y + 'px',
      width: hero.w + 'px',
      height: hero.h + 'px',
      transformOrigin: '0 0',
      willChange: 'transform, opacity',
      backgroundImage: gradient,
    });
    return d;
  };
  // Card: bottom 42 % [transparent, bg 55 % @60 %, bg 90 %]. Hero: bottom 58 % [0, bg 60 % @45 %, bg 88 % @80 %, bg] + top shade.
  const cardShade = shade(`linear-gradient(to bottom, transparent 58%, ${bg}8C 83.2%, ${bg}E6 100%)`);
  const heroShade = shade(`linear-gradient(to bottom, transparent 42%, ${bg}99 68.1%, ${bg}E0 88.4%, ${bg} 100%)`);
  const topPct = Math.min(60, (120 / Math.max(1, hero.h)) * 100);
  const topShade = shade(`linear-gradient(to bottom, rgba(15,11,8,0.55) 0%, transparent ${topPct}%)`);
  inner.append(img, cardShade, heroShade, topShade);
  clip.append(inner);
  root.append(clip);
  document.body.append(root);

  let card: Rect = hero;
  let radius = o.radius;
  const ic = () => cover(o.nw, o.nh, card);
  let icRect = ic();
  const set = (p: number, opacity = 1) => {
    const r = lerpRect(card, hero, p);
    const rad = lerp(radius, 0, p);
    const sx = Math.max(1e-3, r.w / hero.w);
    const sy = Math.max(1e-3, r.h / hero.h);
    const tx = r.x - hero.x;
    const ty = r.y - hero.y;
    clip.style.transform = `translate3d(${tx}px,${ty}px,0) scale(${sx},${sy})`;
    clip.style.borderRadius = `${rad / sx}px / ${rad / sy}px`;
    inner.style.transform = `scale(${1 / sx},${1 / sy}) translate3d(${-tx}px,${-ty}px,0)`;
    // Image: cover crop interpolated (same aspect, uniform scale) + slight zoom hump (0 at both ends).
    const i = lerpRect(icRect, ih, p);
    const z = 1 + 0.04 * Math.sin(Math.PI * p);
    const fw = i.w * z;
    const fh = i.h * z;
    const fx = i.x + i.w / 2 - fw / 2;
    const fy = i.y + i.h / 2 - fh / 2;
    img.style.transform = `translate3d(${fx - ih.x}px,${fy - ih.y}px,0) scale(${fw / ih.w})`;
    const st = `translate3d(${r.x - hero.x}px,${r.y - hero.y}px,0) scale(${r.w / hero.w},${r.h / hero.h})`;
    cardShade.style.transform = heroShade.style.transform = topShade.style.transform = st;
    cardShade.style.opacity = String(1 - p);
    heroShade.style.opacity = topShade.style.opacity = String(p);
    root.style.opacity = String(opacity);
  };
  return {
    root,
    els: [root, clip, inner, img, cardShade, heroShade, topShade],
    set,
    setCard(rect: Rect, rad: number) {
      card = rect;
      radius = rad;
      icRect = ic();
    },
    remove() {
      root.remove();
    },
  };
}

function cardRadius(el: HTMLElement) {
  return parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
}

/** Card side: registers a card image block, so the other cards can be pushed away by a morph. */
export function useMorphCard(ref: RefObject<unknown>) {
  useEffect(() => {
    if (!web) return;
    const el = ref.current;
    if (!(el instanceof HTMLElement)) return;
    cards.add(el);
    return () => void cards.delete(el);
  }, [ref]);
}

/**
 * The other cards on screen, pushed out of the way by the growing card (same progress p):
 * same row → out to the left / right, rows above / below → out to the top / bottom (with a
 * slight spread sideways), fading a little. transform / opacity only. Measure with p = 0.
 */
function neighbours(card: HTMLElement) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const c = card.getBoundingClientRect();
  const cx = c.left + c.width / 2;
  const cy = c.top + c.height / 2;
  const list: { el: HTMLElement; tx: number; ty: number; restore: () => void }[] = [];
  for (const img of cards) {
    const el = img.parentElement;
    if (img === card || !el || !img.isConnected || el.contains(card)) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
    const nx = r.left + r.width / 2;
    const ny = r.top + r.height / 2;
    let tx = 0;
    let ty = 0;
    if (Math.abs(ny - cy) < c.height / 2) tx = nx < cx ? -(r.right + 16) : vw - r.left + 16;
    else {
      ty = ny < cy ? -(r.bottom + 16) : vh - r.top + 16;
      tx = (nx - cx) * 0.35;
    }
    list.push({ el, tx, ty, restore: stash(el, ['transform', 'opacity', 'will-change']) });
  }
  list.forEach((n) => (n.el.style.willChange = 'transform, opacity'));
  return {
    els: list.map((n) => n.el),
    set(p: number) {
      for (const n of list) {
        n.el.style.transform = `translate3d(${n.tx * p}px,${n.ty * p}px,0)`;
        n.el.style.opacity = String(1 - 0.5 * p);
      }
    },
    restore() {
      list.forEach((n) => n.restore());
    },
  };
}

/**
 * Card side: call right before navigating to a detail page. `el` = the card's image block
 * (its ref on web is the DOM element). No-op on native / reduced motion / no loaded photo.
 */
/** A card ↔ hero morph is running or about to start (page-transition.ts skips its slide). */
export const isMorphing = () => busy || (!!pending && performance.now() - pending.t < 1500);

export function captureMorph(el: unknown) {
  if (!web || busy || reduced() || !(el instanceof HTMLElement)) return;
  const img = el.querySelector('img');
  if (!img || !img.complete || !img.naturalWidth) return;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return;
  pending = { card: el, src: img.currentSrc || img.src, nw: img.naturalWidth, nh: img.naturalHeight, radius: cardRadius(el), rect: toRect(r), t: performance.now() };
}

/** Reads and clears the capture (a function: the bundler must not alias the module variable). */
function takePending() {
  const p = pending;
  pending = null;
  return p;
}

/** Hero side: registers the hero and plays the open morph when it was opened from a card. */
export function useHeroMorph(ref: RefObject<unknown>) {
  useLayoutEffect(() => {
    if (!web) return;
    const el = ref.current;
    if (!(el instanceof HTMLElement)) return;
    heroes.push(el);
    const p = takePending();
    if (p && performance.now() - p.t < 1200 && !busy) void runOpen(el, p);
    return () => {
      const i = heroes.indexOf(el);
      if (i >= 0) heroes.splice(i, 1);
    };
  }, [ref]);
}

async function runOpen(hero: HTMLElement, o: Pending) {
  busy = true;
  // Screen wraps its children in a scroll <Reveal> (fade + rise + scale): the hero must be in its
  // final place at once (it is under the overlay anyway); the rest of the page keeps its reveal,
  // which is the "content fades in + rises" part of the morph.
  const settled = settle(hero);
  // Keep the list painted (and the detail screen transparent) BEFORE measuring: one layout only.
  const under = underlay(o.card, hero);
  under?.hold();
  const screen = under?.screen ?? null;
  const restoreScreen = screen ? stash(screen, ['opacity']) : () => {};
  if (screen) screen.style.opacity = '0';
  const heroRect = toRect(hero.getBoundingClientRect());
  if (!heroRect.w || !heroRect.h) {
    settled();
    restoreScreen();
    under?.release(true);
    busy = false;
    return;
  }
  const ov = makeOverlay(o, heroRect);
  ov.setCard(o.rect, o.radius);
  ov.set(0);
  origins.set(hero, o);
  const push = under ? neighbours(o.card) : null;
  const restoreCard = stash(o.card, ['opacity']);
  o.card.style.opacity = '0';
  if (screen) screen.style.opacity = '0';
  // Hero copy / controls (everything but the photo pager and the shades) appear at the hand-off.
  const extras = [...hero.children].slice(1).filter((c): c is HTMLElement => c instanceof HTMLElement && !getComputedStyle(c).backgroundImage.includes('gradient'));
  const restoreExtras = extras.map((c) => stash(c, ['opacity', 'transform', 'transition']));
  extras.forEach((c) => (c.style.opacity = '0'));

  let done = false;
  let owned = true;
  const unlock = () => {
    if (owned) busy = false;
    owned = false;
  };
  const finish = () => {
    if (done) return;
    done = true;
    cancelRunning();
    ov.remove();
    restoreCard();
    restoreScreen();
    settled();
    under?.release(true);
    push?.restore();
    restoreExtras.forEach((r) => r());
    unlock();
  };
  const safety = setTimeout(finish, SAFETY_MS);
  try {
    await play(
      OPEN_MS,
      [...ov.els, ...(push?.els ?? []), ...(screen ? [screen] : [])],
      (p, ms) => {
        ov.set(p);
        push?.set(p);
        // Detail page fades in over the last ~60 %.
        if (screen) screen.style.opacity = String(clamp((ms / OPEN_MS - 0.4) / 0.6));
      },
      easeOut,
      () => under?.hold(),
    );
    if (done) return;
    // The real hero photo is the same (cached) source: make sure it painted before handing off.
    const real = hero.querySelector('img');
    for (let i = 0; i < 20 && real && !(real.complete && real.naturalWidth); i++) await wait(20);
    under?.release(true);
    push?.restore();
    restoreCard();
    restoreScreen();
    settled();
    extras.forEach((c) => {
      c.style.transform = 'translate3d(0,16px,0)';
    });
    await raf();
    extras.forEach((c) => {
      c.style.transition = 'opacity 360ms cubic-bezier(.2,.7,.2,1), transform 360ms cubic-bezier(.2,.7,.2,1)';
      c.style.opacity = '1';
      c.style.transform = 'translate3d(0,0,0)';
    });
    ov.root.style.transition = 'opacity 140ms linear';
    ov.root.style.opacity = '0';
    ov.root.style.pointerEvents = 'none';
    unlock();
    await wait(380);
  } finally {
    clearTimeout(safety);
    finish();
  }
}

/**
 * Puts the hero's <Reveal> wrapper (if any) in its final state with no transition. Only the
 * transition is restored afterwards: opacity / transform are left at their final values, which
 * are the ones React sets once the reveal has played (never restore a stale "hidden" state).
 */
function settle(hero: HTMLElement) {
  const w = hero.parentElement;
  if (!w || !/transform|opacity/.test(w.style.transitionProperty)) return () => {};
  const restore = stash(w, ['transition-property']);
  w.style.transitionProperty = 'none';
  w.style.opacity = '1';
  w.style.transform = 'none';
  return restore;
}

function topHero() {
  for (let i = heroes.length - 1; i >= 0; i--) if (visible(heroes[i])) return heroes[i];
  return null;
}

function scroller(el: HTMLElement) {
  for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
    const oy = getComputedStyle(n).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight) return n;
  }
  return null;
}

function onScreen(r: Rect) {
  return r.w > 0 && r.h > 0 && r.y + r.h > 0 && r.y < window.innerHeight && r.x + r.w > 0 && r.x < window.innerWidth;
}

/**
 * Back from a detail page opened from a card: scrolls to top, shrinks the hero back into the
 * card, then calls `navigate` (router.back…). Anything else → `navigate()` right away.
 */
export function closeMorph(navigate: () => void, { dx = 0 }: { dx?: number } = {}) {
  if (!web) return navigate();
  if (busy) return;
  const hero = topHero();
  const o = hero && origins.get(hero);
  if (!hero || !o || reduced() || !o.card.isConnected) return navigate();
  void runClose(hero, o, navigate, dx);
}

/** Swipe-back: true when the morph takes over (the hero is still on screen). */
export function swipeMorphBack(dx: number, navigate: () => void) {
  if (!web || busy || reduced()) return false;
  const hero = topHero();
  const o = hero && origins.get(hero);
  if (!hero || !o || !o.card.isConnected) return false;
  const r = hero.getBoundingClientRect();
  if (r.bottom < r.height * 0.5) return false;
  void runClose(hero, o, navigate, dx);
  return true;
}

async function runClose(hero: HTMLElement, o: Origin, navigate: () => void, dx: number) {
  busy = true;
  let navigated = false;
  const go = () => {
    if (navigated) return;
    navigated = true;
    navigate();
  };
  // Lock while scrolling back up.
  const lock = document.createElement('div');
  Object.assign(lock.style, { position: 'fixed', inset: '0', zIndex: '2147483000', touchAction: 'none' });
  document.body.append(lock);
  let ov: Overlay | null = null;
  let under: ReturnType<typeof underlay> = null;
  let restoreCard = () => {};
  let restoreScreen = () => {};
  let push: ReturnType<typeof neighbours> | null = null;
  let screenEl: HTMLElement | null = null;
  const finish = () => {
    cancelRunning();
    lock.remove();
    ov?.remove();
    push?.restore();
    restoreCard();
    // The navigator pops the detail screen a few frames after `navigate()`: putting its opacity
    // back now would flash the detail page over the list for a frame. Wait until it is gone.
    const el = screenEl;
    const restoreS = restoreScreen;
    if (navigated && el) {
      const t0 = performance.now();
      const check = () => {
        if (!el.isConnected || getComputedStyle(el).display === 'none' || performance.now() - t0 > 1500) restoreS();
        else requestAnimationFrame(check);
      };
      check();
    } else restoreS();
    under?.release(!navigated);
    busy = false;
  };
  const safety = setTimeout(() => {
    go();
    finish();
  }, SAFETY_MS);
  try {
    const sc = !dx ? scroller(hero) : null;
    if (sc && sc.scrollTop > 1) {
      const from = sc.scrollTop;
      await tween(Math.min(800, 260 + from * 0.35), (p) => (sc.scrollTop = from * (1 - p)), easeInOut);
    }
    const heroRect0 = toRect(hero.getBoundingClientRect());
    under = underlay(o.card, hero);
    under?.hold();
    const cardRect = toRect(o.card.getBoundingClientRect());
    ov = makeOverlay(o, heroRect0);
    ov.root.style.transform = dx ? `translate3d(${dx}px,0,0)` : '';
    const screen = under?.screen ?? null;
    screenEl = screen;
    restoreScreen = screen ? stash(screen, ['opacity']) : () => {};
    if (!onScreen(cardRect) || !screen) {
      // Card scrolled away: just fade the page out over the list.
      ov.remove();
      if (screen)
        await tween(280, (p) => {
          under?.hold();
          screen.style.opacity = String(1 - p);
        });
      go();
      await raf();
      return;
    }
    ov.setCard(cardRect, cardRadius(o.card));
    restoreCard = stash(o.card, ['opacity']);
    o.card.style.opacity = '0';
    // The other cards wait off-screen and slide back in as the hero shrinks.
    push = neighbours(o.card);
    push.set(1);
    // The overlay first covers the hero (copy fades away under it), unless a swipe already moved it.
    if (dx) {
      if (screen) screen.style.opacity = '0';
      ov.set(1);
    } else {
      ov.set(1, 0);
      await play(100, ov.els, (p) => ov!.set(1, p), (t) => t, () => under?.hold());
    }
    const o2 = ov;
    await play(
      CLOSE_MS,
      [...o2.els, ...push.els, ...(screen ? [screen] : [])],
      (p, ms) => {
        o2.set(1 - p);
        push?.set(1 - p);
        if (dx) o2.root.style.transform = `translate3d(${dx * (1 - p)}px,0,0)`;
        if (screen) screen.style.opacity = String(1 - clamp(ms / 220));
      },
      easeOut,
      () => under?.hold(),
    );
    restoreCard();
    restoreCard = () => {};
    go();
    // Let the list paint under the overlay before removing it (no flash).
    await raf();
    await raf();
  } finally {
    clearTimeout(safety);
    go();
    finish();
  }
}

/** Escape (web) on a page with a CinemaHero: same as tapping « ← RETOUR ». */
export function useEscapeBack(onPress: () => void, ref: RefObject<unknown>) {
  useEffect(() => {
    if (!web) return;
    const onKey = (e: KeyboardEvent) => {
      // Only the « Retour » of the page on top (stacked pages stay mounted, hidden).
      const own = ref.current;
      if (!(own instanceof HTMLElement) || !visible(own)) return;
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      const hero = topHero();
      if (!hero) return;
      e.preventDefault();
      closeMorph(onPress);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onPress, ref]);
}
