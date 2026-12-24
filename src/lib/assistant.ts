import { scanApiBase } from '@/lib/scan';
import { stockOf, useStore } from '@/store';

export type ChatMsg = { role: 'user' | 'assistant'; content: string };
export type AssistantError = 'no_key' | 'offline' | 'rate_limited' | 'failed';

/** Short text summary of the cave for the assistant (names, formats, stock, humidors). */
export function caveContext(): string {
  const { items, humidors, logs } = useStore.getState();
  const inStock = items.filter((i) => stockOf(i) > 0);
  const lines = inStock.slice(0, 60).map((i) => `- ${i.brand} ${i.line} (${i.vitola}, ${i.strength}, cape ${i.wrapperShade}) : ${stockOf(i)} en stock`);
  const h = humidors.map((x) => `- Humidor ${x.name} (${x.kind}, ${x.capacity} places)`);
  const smoked = logs.length;
  return [`${inStock.length} références en stock.`, ...lines, ...h, `${smoked} dégustations notées.`].join('\n');
}

export async function ask(messages: ChatMsg[], signal?: AbortSignal): Promise<{ ok: true; reply: string } | { ok: false; error: AssistantError }> {
  let res: Response;
  try {
    res = await fetch(`${scanApiBase()}/api/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, context: caveContext() }),
      signal,
    });
  } catch {
    return { ok: false, error: 'offline' };
  }
  const body = (await res.json().catch(() => null)) as { reply?: string; error?: string } | null;
  if (res.ok && body?.reply) return { ok: true, reply: body.reply };
  if (body?.error === 'no_key' || body?.error === 'rate_limited') return { ok: false, error: body.error };
  if (res.status === 404 || !body) return { ok: false, error: 'offline' };
  return { ok: false, error: 'failed' };
}
