// Relais Claude : utilisé quand Gemini n'est plus disponible (quota épuisé, surcharge).
// Clé : ANTHROPIC_API_KEY dans .env (PC) ou dans les variables d'environnement Vercel.
import Anthropic from '@anthropic-ai/sdk';
import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';

export const CLAUDE_MODEL = process.env.CLAUDE_MODEL || 'claude-opus-5-6';
export const hasClaude = () => !!process.env.ANTHROPIC_API_KEY;

let client;
const getClient = () => (client ??= new Anthropic());

/**
 * One structured JSON answer from Claude.
 * @param {{ system: string, content: Anthropic.Beta.Messages.BetaContentBlockParam[] | string, schema: object, maxTokens?: number }} o
 */
export async function claudeJson({ system, content, schema, maxTokens = 8000 }) {
  const { parse: _parse, ...format } = jsonSchemaOutputFormat(schema);
  const res = await getClient().beta.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: maxTokens,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default', // si le modèle décline, l'API relance sur un modèle de secours
    system,
    messages: [{ role: 'user', content }],
    output_config: { effort: 'low', format },
  });
  if (res.stop_reason !== 'end_turn') throw new Error(`claude: ${res.stop_reason}`);
  const texts = res.content.filter((b) => b.type === 'text');
  const last = texts[texts.length - 1];
  if (!last) throw new Error('claude: réponse vide');
  return JSON.parse(last.text);
}
