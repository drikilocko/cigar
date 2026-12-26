import { scanApiBase } from './scan';

/**
 * A web photo saved into the app: our server re-encodes it as a light WebP (≤ 640 px,
 * ~5–40 kB) and the app keeps it as a data URI (it survives reloads, works offline).
 * Already-saved photos (data:, file:) come back unchanged; on failure: undefined (keep the link).
 */
const done = new Map<string, string>();

export async function saveWebImage(url: string): Promise<string | undefined> {
  if (!/^https?:\/\//i.test(url)) return url;
  const known = done.get(url);
  if (known) return known;
  try {
    const res = await fetch(`${scanApiBase()}/api/img?${new URLSearchParams({ url })}`);
    if (!res.ok) return undefined;
    const blob = await res.blob();
    const data = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(r.error);
      r.readAsDataURL(blob);
    });
    if (!data.startsWith('data:image/')) return undefined;
    done.set(url, data);
    return data;
  } catch {
    return undefined;
  }
}
