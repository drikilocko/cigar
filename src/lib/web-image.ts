/**
 * Free cigar photo, no key: Openverse first (Creative Commons images from Wikimedia, Flickr…,
 * CORS-enabled), then Wikimedia Commons. Only openly licensed images, with author and licence.
 */
export type WebImage = { url: string; license: string; author: string; sourceUrl: string };

const cache = new Map<string, Promise<WebImage | null>>();
const FREE = /^(cc|public domain|pd|cc0)/i;

type OvResult = { thumbnail?: string; url?: string; license: string; license_version?: string; creator?: string; foreign_landing_url?: string; source?: string };
// Most reusable licences first.
const RANK = ['cc0', 'pdm', 'by', 'by-sa', 'by-nc', 'by-nc-sa', 'by-nd', 'by-nc-nd'];

/**
 * Light image URL: Wikimedia originals are 2–6 MB and Openverse's thumb proxy fails on them,
 * so use Wikimedia’s own 500 px thumbnail (a standard size; others return 400); other sources use the Openverse thumbnail.
 */
function lightUrl(x: OvResult): string {
  const m = x.url?.match(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/([0-9a-f])\/([0-9a-f]{2})\/([^/?#]+)$/);
  if (m) return `https://upload.wikimedia.org/wikipedia/commons/thumb/${m[1]}/${m[2]}/${m[3]}/500px-${m[3]}`;
  return x.thumbnail ?? x.url!;
}

async function openverse(q: string): Promise<WebImage | null> {
  const r = await fetch(`https://api.openverse.org/v1/images/?page_size=12&mature=false&q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(5000) });
  if (!r.ok) return null;
  const j = (await r.json()) as { results?: OvResult[] };
  const best = (j.results ?? [])
    .filter((x) => x.thumbnail || x.url)
    .sort((a, b) => RANK.indexOf(a.license) - RANK.indexOf(b.license))[0];
  if (!best) return null;
  const lic = best.license === 'cc0' || best.license === 'pdm' ? best.license.toUpperCase() : `CC ${best.license.toUpperCase()}${best.license_version ? ` ${best.license_version}` : ''}`;
  return { url: lightUrl(best), license: lic, author: best.creator || best.source || 'Openverse', sourceUrl: best.foreign_landing_url ?? '' };
}

async function search(q: string): Promise<WebImage | null> {
  const url =
    'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*' +
    `&generator=search&gsrnamespace=6&gsrlimit=10&gsrsearch=${encodeURIComponent(`${q} filetype:bitmap`)}` +
    '&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=720';
  const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
  const j = (await r.json()) as {
    query?: { pages?: Record<string, { index: number; imageinfo?: { thumburl?: string; descriptionurl: string; extmetadata?: Record<string, { value: string }> }[] }> };
  };
  const pages = Object.values(j.query?.pages ?? {}).sort((a, b) => a.index - b.index);
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    const meta = ii?.extmetadata ?? {};
    const license = meta.LicenseShortName?.value ?? '';
    if (!ii?.thumburl || !FREE.test(license)) continue;
    const author = (meta.Artist?.value ?? '').replace(/<[^>]+>/g, '').trim() || 'Wikimedia Commons';
    return { url: ii.thumburl, license, author, sourceUrl: ii.descriptionurl };
  }
  return null;
}

/** Best openly licensed photo for « brand line »: exact name first, then the brand. Cached. */
export function findCigarImage(brand: string, line: string): Promise<WebImage | null> {
  const key = `${brand}|${line}`.toLowerCase();
  let p = cache.get(key);
  if (!p) {
    p = (async () => {
      try {
        const exact = `${brand} ${line} cigar`.replace(/\s+/g, ' ');
        return (await openverse(exact)) ?? (await openverse(`${brand} cigar`)) ?? (await search(exact).catch(() => null));
      } catch {
        return null;
      }
    })();
    cache.set(key, p);
  }
  return p;
}
