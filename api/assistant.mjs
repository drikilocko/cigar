/** Vercel route: POST /api/assistant { messages, context } → { reply }. Needs OPENAI_API_KEY in Vercel. */
import { guard } from '../server/guard.mjs';
import { AssistantError, askAssistant } from '../server/assistant-core.mjs';

export default async function handler(req, res) {
  if (!guard(req, res, { name: 'assistant', max: 30 })) return;
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = null;
    }
  }
  try {
    return res.status(200).json(await askAssistant(body?.messages, body?.context));
  } catch (e) {
    if (e instanceof AssistantError) return res.status(e.status).json({ error: e.code, detail: e.detail });
    console.error('[assistant]', e);
    return res.status(500).json({ error: 'server' });
  }
}
