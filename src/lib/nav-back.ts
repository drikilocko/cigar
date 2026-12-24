import { router, type Href } from 'expo-router';

/**
 * Logical parent of a page, used when there is no history to go back to (fresh load,
 * shared link, app reloaded after an update). Going "back" then lands where the page
 * naturally belongs, never blindly on Home.
 */
export function parentOf(path: string): Href {
  const p = path.replace(/\/+$/, '') || '/';
  if (/^\/item\//.test(p)) return { pathname: '/cigares', params: { view: 'cave' } };
  if (/^\/cigar\//.test(p)) return { pathname: '/cigares', params: { view: 'explore' } };
  if (/^\/humidor\/.+/.test(p)) return '/humidor';
  if (p === '/humidor') return { pathname: '/cigares', params: { view: 'cave' } };
  if (/^\/log\//.test(p)) return '/journal';
  if (/^\/tools\/.+/.test(p)) return '/tools';
  if (/^\/guides\/.+/.test(p)) return '/guides';
  if (/^\/(favorites|alerts|compare|browse|finder)$/.test(p)) return '/cigares';
  return '/';
}

/**
 * How many pages the user really opened in this session (web). On a deep link the router
 * builds a fake stack under the page (the tabs), so canGoBack() is true even though there
 * is nothing the user saw before: we track real history ourselves.
 */
let depth = 0;
const web = typeof window !== 'undefined' && typeof history !== 'undefined';
if (web) {
  const push = history.pushState.bind(history);
  history.pushState = ((...a: Parameters<History['pushState']>) => {
    const before = location.pathname;
    push(...a);
    // Only a real page change counts (prefetching / param updates also push states).
    if (location.pathname !== before) depth++;
  }) as History['pushState'];
  window.addEventListener('popstate', () => {
    depth = Math.max(0, depth - 1);
  });
}
/** Is there a page the user actually came from? */
export function hasRealBack() {
  return web ? depth > 0 && router.canGoBack() : router.canGoBack();
}

/** Back to the previous page; without history, to the page's logical parent. */
export function goBackOrParent() {
  if (hasRealBack()) router.back();
  else router.replace(parentOf(typeof location !== 'undefined' ? location.pathname : '/'));
}
