/**
 * Sea Cave assistant with OpenAI (Chat Completions over HTTPS), shared by the PC server and the
 * Vercel function. The key (OPENAI_API_KEY) stays server-side. OPENAI_MODEL overrides the model.
 */
export class AssistantError extends Error {
  constructor(code, status, detail) {
    super(code);
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}

const SYSTEM = `Tu es le sommelier cigare de l'app Sea Cave : chaleureux, précis, concis (5 phrases max sauf si on te demande plus).
Tu conseilles sur les cigares, les accords (boissons, moments), la conservation (humidité 65-72 %, température 16-20 °C), le vieillissement et les achats.
Tu t'appuies d'abord sur la cave de l'utilisateur (fournie ci-dessous) : cite les cigares qu'il possède par leur nom exact quand c'est pertinent.
Réponds dans la langue de l'utilisateur. Ne donne pas de conseils médicaux ; rappelle la modération seulement si on te le demande.`;

let resolvedModel = process.env.OPENAI_MODEL || 'gpt-5-mini';

async function openai(path, body) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new AssistantError('no_key', 503);
  const r = await fetch(`https://api.openai.com/v1/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(55_000),
  });
  const j = await r.json().catch(() => null);
  return { r, j };
}

/** The configured model is unknown to this account: pick an available small chat model. */
async function fallbackModel() {
  const { j } = await openai('models');
  const ids = (j?.data ?? []).map((m) => m.id).filter((id) => /^gpt-/.test(id) && !/(audio|realtime|transcribe|tts|image|search)/.test(id));
  return ids.find((id) => /mini/.test(id)) ?? ids[0];
}

/** messages: [{ role: 'user' | 'assistant', content }], context: short text summary of the cave. */
export async function askAssistant(messages, context) {
  const clean = (Array.isArray(messages) ? messages : [])
    .filter((m) => (m?.role === 'user' || m?.role === 'assistant') && typeof m.content === 'string')
    .slice(-12)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  if (!clean.length) throw new AssistantError('bad_request', 400);
  const payload = (model) => ({
    model,
    messages: [{ role: 'system', content: `${SYSTEM}\n\nCave de l'utilisateur :\n${String(context || 'vide').slice(0, 6000)}` }, ...clean],
  });
  let { r, j } = await openai('chat/completions', payload(resolvedModel));
  if (r.status === 404 || j?.error?.code === 'model_not_found') {
    const m = await fallbackModel();
    if (m) {
      resolvedModel = m;
      ({ r, j } = await openai('chat/completions', payload(m)));
    }
  }
  if (!r.ok) {
    if (r.status === 401) throw new AssistantError('no_key', 503);
    if (r.status === 429) throw new AssistantError('rate_limited', 429, j?.error?.message);
    throw new AssistantError('api', 502, `${r.status} ${j?.error?.message ?? ''}`.slice(0, 300));
  }
  const text = j?.choices?.[0]?.message?.content ?? '';
  if (!text) throw new AssistantError('empty', 502);
  return { reply: text, model: resolvedModel };
}
