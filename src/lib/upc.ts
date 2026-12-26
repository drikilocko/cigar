import { scanApiBase } from './scan';

export type UpcProduct = { title: string; brand: string; image: string };

/** Box barcode → product name and shop photo (UPCitemdb through our server). Undefined if unknown. */
export async function lookupProduct(code: string, signal?: AbortSignal): Promise<UpcProduct | undefined> {
  if (!/^\d{8,14}$/.test(code)) return undefined;
  try {
    const res = await fetch(`${scanApiBase()}/api/upc?code=${code}`, { signal });
    const j = (await res.json()) as { found?: boolean } & Partial<UpcProduct>;
    return j.found && j.title ? { title: j.title, brand: j.brand ?? '', image: j.image ?? '' } : undefined;
  } catch {
    return undefined;
  }
}
