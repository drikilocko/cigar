import { useEffect, useRef, useState, type CSSProperties } from 'react';

import { squirclePath } from '@/lib/squircle';
import { getLang, localeOf } from '@/i18n/lang';

/**
 * "Mode PC": on a desktop browser the app runs inside an iPhone-sized device
 * (393×852 pt, like an iPhone 15/16 Pro) instead of being stretched across a wide window.
 *
 * The app itself runs in a same-origin <iframe>, so it gets a real 393 px viewport:
 * every layout, sticky bar, modal and safe-area behaves exactly as on a phone.
 * Corners are true iPhone continuous corners (squircle clip-path), not CSS border-radius.
 */
const W = 393;
const H = 852;
const BEZEL = 12;
const SCREEN_R = 55; // iPhone 15 Pro display corner radius (pt)
const STATUS_H = 54;
const HOME_H = 20;

const OUTER = squirclePath(W + BEZEL * 2, H + BEZEL * 2, SCREEN_R + BEZEL);
const SCREEN = squirclePath(W, H, SCREEN_R);

export const FRAME_KEY = 'vitola-frame';

/** iPhone preview requested on a large screen (top-level window, not an installed PWA). */
export function shouldUsePcShell(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.self !== window.top) return false;
    if (window.matchMedia('(display-mode: standalone)').matches) return false;
    // Opt-in only: the sidebar's "Aperçu iPhone" button or ?frame in the URL.
    const wanted = window.sessionStorage.getItem(FRAME_KEY) === '1' || new URLSearchParams(window.location.search).has('frame');
    return wanted && window.innerWidth >= 700;
  } catch {
    return false;
  }
}

function useClock() {
  const fmt = () => new Date().toLocaleTimeString(localeOf(getLang()), { hour: '2-digit', minute: '2-digit' });
  const [t, setT] = useState(fmt);
  useEffect(() => {
    const id = setInterval(() => setT(fmt()), 15_000);
    return () => clearInterval(id);
  }, []);
  return t;
}

function useFitScale() {
  const calc = () => Math.min(1, (window.innerHeight - 110) / (H + BEZEL * 2), (window.innerWidth - 48) / (W + BEZEL * 2));
  const [s, setS] = useState(calc);
  useEffect(() => {
    const on = () => setS(calc());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return s;
}

export function PcShell() {
  const time = useClock();
  const scale = useFitScale();
  const frame = useRef<HTMLIFrameElement>(null);
  // Same URL as the outer page, so deep links (/cigar/xyz) open on the right screen.
  const [src] = useState(() => window.location.pathname + window.location.search + window.location.hash);

  // Keep the browser address bar in sync with the phone's current screen.
  useEffect(() => {
    let last = '';
    const id = setInterval(() => {
      try {
        const loc = frame.current?.contentWindow?.location;
        if (!loc) return;
        const url = loc.pathname + loc.search + loc.hash;
        if (url !== last) {
          last = url;
          window.history.replaceState(null, '', url);
          const title = frame.current?.contentDocument?.title;
          if (title) document.title = title;
        }
      } catch {
        /* cross-origin: ignore */
      }
    }, 400);
    return () => clearInterval(id);
  }, []);

  const exitFrame = () => {
    sessionStorage.removeItem(FRAME_KEY);
    window.location.reload();
  };

  return (
    <div style={css.stage}>
      <style>{STAGE_CSS}</style>
      <div style={css.glowA} />
      <div style={css.glowB} />

      <div data-pc-device style={{ ...css.device, transform: `scale(${scale})` }}>
        {/* Side buttons */}
        <span style={{ ...css.btn, left: -3, top: 150, height: 32 }} />
        <span style={{ ...css.btn, left: -3, top: 210, height: 62 }} />
        <span style={{ ...css.btn, left: -3, top: 285, height: 62 }} />
        <span style={{ ...css.btn, right: -3, top: 240, height: 96 }} />

        <div style={css.bezel}>
          <div style={css.screen}>
            {/* Status bar */}
            <div style={css.status}>
              <span style={css.time}>{time}</span>
              <span style={css.island} />
              <span style={css.icons}>
                <svg width="18" height="12" viewBox="0 0 18 12" aria-hidden>
                  <rect x="0" y="8" width="3" height="4" rx="1" fill="#F4EEE6" />
                  <rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="#F4EEE6" />
                  <rect x="10" y="3" width="3" height="9" rx="1" fill="#F4EEE6" />
                  <rect x="15" y="0" width="3" height="12" rx="1" fill="#F4EEE6" />
                </svg>
                <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden>
                  <path d="M8 11.5 5.6 9a3.4 3.4 0 0 1 4.8 0L8 11.5Zm-4.3-4.4L2 5.4a8.5 8.5 0 0 1 12 0l-1.7 1.7a6 6 0 0 0-8.6 0ZM.2 3.6 0 3.4a11 11 0 0 1 16 0l-.2.2-1.5 1.5a9 9 0 0 0-12.6 0L.2 3.6Z" fill="#F4EEE6" />
                </svg>
                <svg width="27" height="13" viewBox="0 0 27 13" aria-hidden>
                  <rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="#F4EEE6" strokeOpacity=".4" />
                  <rect x="2" y="2" width="18" height="9" rx="2" fill="#F4EEE6" />
                  <path d="M25 4.5v4a2 2 0 0 0 0-4Z" fill="#F4EEE6" fillOpacity=".5" />
                </svg>
              </span>
            </div>
            <iframe ref={frame} title="Sea Cave" src={src} style={css.iframe} allow="camera; geolocation; clipboard-write" />
            <span style={css.home} />
          </div>
        </div>
      </div>

      <div style={css.toolbar}>
        <span style={css.brand}>Sea Cave</span>
        <span style={css.sep} />
        <button type="button" style={css.tool} onClick={() => frame.current?.contentWindow?.location.reload()}>
          Recharger
        </button>
        <button type="button" style={css.tool} onClick={exitFrame}>
          Version bureau
        </button>
      </div>
    </div>
  );
}

const STAGE_CSS = `
html,body{overflow:hidden;height:100%}
body::before{display:none!important}
@media (prefers-reduced-motion:no-preference){[data-pc-device]{transition:transform .25s ease}}
`;

const css: Record<string, CSSProperties> = {
  stage: {
    position: 'fixed',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 56, // room for the toolbar under the device
    boxSizing: 'border-box',
    background: 'radial-gradient(1200px 700px at 50% 40%, #1d1813 0%, #0b0a09 60%, #060505 100%)',
    overflow: 'hidden',
    fontFamily: 'IBMPlexMono_500Medium, ui-monospace, Consolas, monospace',
  },
  glowA: {
    position: 'absolute', width: 620, height: 620, left: '50%', top: '50%', marginLeft: -560, marginTop: -420,
    background: 'radial-gradient(circle, rgba(226,184,92,0.16), transparent 65%)', filter: 'blur(20px)', pointerEvents: 'none',
  },
  glowB: {
    position: 'absolute', width: 560, height: 560, left: '50%', top: '50%', marginLeft: 40, marginTop: -60,
    background: 'radial-gradient(circle, rgba(224,100,58,0.10), transparent 65%)', filter: 'blur(24px)', pointerEvents: 'none',
  },
  device: {
    position: 'relative',
    width: W + BEZEL * 2,
    height: H + BEZEL * 2,
    flexShrink: 0,
    transformOrigin: 'center center',
    filter: 'drop-shadow(0 40px 80px rgba(0,0,0,0.65)) drop-shadow(0 0 1px rgba(255,255,255,0.25))',
  },
  btn: { position: 'absolute', width: 3, borderRadius: 2, background: 'linear-gradient(90deg,#2a2622,#4a433c)' },
  bezel: {
    position: 'absolute',
    inset: 0,
    padding: BEZEL,
    background: 'linear-gradient(145deg,#3b3631 0%,#1a1816 30%,#0d0c0b 60%,#2c2824 100%)',
    clipPath: `path('${OUTER}')`,
  },
  screen: {
    position: 'relative',
    width: W,
    height: H,
    background: '#000000',
    clipPath: `path('${SCREEN}')`,
    overflow: 'hidden',
  },
  status: {
    position: 'absolute', top: 0, left: 0, right: 0, height: STATUS_H, zIndex: 2,
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 30px 0 44px',
    background: '#000000', color: '#F4EEE6', pointerEvents: 'none',
  },
  time: { fontFamily: 'SpaceGrotesk_600SemiBold, system-ui, -apple-system, sans-serif', fontSize: 16, fontWeight: 600, letterSpacing: -0.2, width: 54 },
  island: { width: 124, height: 36, borderRadius: 20, background: '#000', marginTop: -2 },
  icons: { display: 'flex', gap: 6, alignItems: 'center', width: 80, justifyContent: 'flex-end' },
  iframe: {
    position: 'absolute', top: STATUS_H, left: 0, width: W, height: H - STATUS_H - HOME_H,
    border: 0, background: '#000000', display: 'block',
  },
  home: {
    position: 'absolute', bottom: 7, left: '50%', width: 134, height: 5, marginLeft: -67,
    borderRadius: 3, background: 'rgba(244,238,230,0.85)', zIndex: 2, pointerEvents: 'none',
  },
  toolbar: {
    position: 'absolute', bottom: 18, left: '50%', transform: 'translateX(-50%)',
    display: 'flex', alignItems: 'center', gap: 6, padding: '6px 8px 6px 16px', borderRadius: 999,
    background: 'rgba(34,30,26,0.55)', backdropFilter: 'blur(18px) saturate(180%)',
    WebkitBackdropFilter: 'blur(18px) saturate(180%)', border: '1px solid rgba(255,255,255,0.1)',
    color: '#F4EEE6', fontSize: 13,
  },
  brand: { fontFamily: 'SpaceGrotesk_700Bold, system-ui, sans-serif', color: '#E6BA6C', fontSize: 15 },
  sep: { width: 1, height: 16, background: 'rgba(255,255,255,0.15)', margin: '0 6px' },
  tool: {
    font: 'inherit', color: '#F4EEE6', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: 999, padding: '6px 12px', cursor: 'pointer',
  },
};
