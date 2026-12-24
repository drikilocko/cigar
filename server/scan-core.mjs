/**
 * Cigar photo scan with Google Gemini, shared by the PC server (scripts/pc-server.mjs)
 * and the Vercel function (api/scan.mjs). The key (GEMINI_API_KEY) stays server-side.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/* ------------------------------------------------------------------ catalog */

// Small summary of the in-app catalog, so the model can return the matching id.
function loadCatalog() {
  try {
    let src;
    try {
      src = readFileSync(join(ROOT, 'src/data/catalog.ts'), 'utf8');
    } catch {
      src = readFileSync(join(process.cwd(), 'src/data/catalog.ts'), 'utf8'); // Vercel bundle
    }
    const out = [];
    const re = /id: '([^']+)', brand: '([^']+)', line: '([^']+)', vitola: '([^']+)'/g;
    let m;
    while ((m = re.exec(src))) out.push({ id: m[1], name: `${m[2]} ${m[3]} (${m[4]})` });
    return out;
  } catch {
    return [];
  }
}
const CATALOG = loadCatalog();

/* ------------------------------------------------------------------ AI scan */

const STRENGTHS = ['Légère', 'Légère-Moyenne', 'Moyenne', 'Moyenne-Corsée', 'Corsée'];
const SHADES = ['Double Claro', 'Claro', 'Natural', 'Colorado Claro', 'Colorado', 'Colorado Maduro', 'Maduro', 'Oscuro'];
const VITOLAS = ['Robusto', 'Corona', 'Petit Corona', 'Churchill', 'Toro', 'Lancero', 'Torpedo', 'Belicoso', 'Perfecto', 'Gordo', 'Lonsdale', 'Panatela'];

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'identified', 'confidence', 'catalogId', 'brand', 'line', 'vitola', 'lengthIn', 'ringGauge', 'country',
    'wrapper', 'wrapperShade', 'binder', 'filler', 'strength', 'flavors', 'pairings', 'priceEstimate', 'priceBox', 'boxCount',
    'description', 'tips',
  ],
  properties: {
    identified: { type: 'boolean', description: 'true if a cigar (brand at least) is recognised' },
    confidence: { type: 'integer', description: '0-100' },
    catalogId: { type: 'string', description: 'id from the catalog list if it is exactly that cigar, else ""' },
    brand: { type: 'string' },
    line: { type: 'string' },
    vitola: { type: 'string', enum: [...VITOLAS, 'Autre'] },
    lengthIn: { type: 'number', description: 'length in inches, 0 if unknown' },
    ringGauge: { type: 'integer', description: 'ring gauge, 0 if unknown' },
    country: { type: 'string', description: 'country of manufacture, in French' },
    wrapper: { type: 'string', description: 'wrapper leaf origin/type' },
    wrapperShade: { type: 'string', enum: SHADES },
    binder: { type: 'string' },
    filler: { type: 'string' },
    strength: { type: 'string', enum: STRENGTHS },
    flavors: { type: 'array', items: { type: 'string' }, description: '3-6 typical flavor notes, French' },
    pairings: { type: 'array', items: { type: 'string' }, description: '1-3 drink pairings, French' },
    priceEstimate: { type: 'number', description: 'typical retail price per cigar in EUR (Europe), 0 only if you really cannot estimate' },
    priceBox: { type: 'number', description: 'typical retail price of a full box in EUR, 0 if unknown' },
    boxCount: { type: 'number', description: 'number of cigars in the usual box, 0 if unknown' },
    description: { type: 'string', description: '2-3 sentences in French' },
    tips: { type: 'string', description: 'if not identified or low confidence: how to retake the photo (French), else ""' },
  },
};

const SYSTEM = `Tu es l'expert tabac de l'app Sea Cave. On t'envoie la photo d'un cigare (bague, boîte ou cigare entier).
Identifie la marque, la ligne et le format à partir du texte et des couleurs de la bague, du logo, des motifs et de la forme.
Renvoie les caractéristiques typiques de ce cigare (origine, cape/sous-cape/tripe, force, arômes) et TOUJOURS une estimation du prix public en euros : prix à l'unité, prix de la boîte et nombre de cigares par boîte. Le prix est très important pour l'utilisateur : donne ta meilleure estimation réaliste plutôt que 0.
Si la photo ne permet pas d'identifier la marque avec une confiance raisonnable, mets identified=false, donne ta meilleure hypothèse si tu en as une et explique dans "tips" comment refaire la photo (bague face à l'objectif, bonne lumière, net).
N'invente pas de fausses précisions : laisse lengthIn/ringGauge à 0 si tu ne sais pas.
Tout le texte est en français.

Catalogue de l'app (renvoie catalogId uniquement si c'est exactement ce cigare, même format) :
${CATALOG.map((c) => `- ${c.id}: ${c.name}`).join('\n')}`;

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const GEMINI_URL = (model) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

export class ScanError extends Error {
  constructor(code, status, detail, upstream) {
    super(code);
    this.upstream = upstream;
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}

/** One Gemini call. The key stays on this server (header), never in the app. */
async function callGemini(image, mediaType, withSchema, model = GEMINI_MODEL, ask = 'Identifie ce cigare.') {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new ScanError('no_key', 503);
  // Low thinking: identification is a quick look, and it cuts the wait a lot.
  const generationConfig = { responseMimeType: 'application/json', temperature: 0.2, thinkingConfig: { thinkingLevel: 'low' } };
  if (withSchema) generationConfig.responseJsonSchema = SCHEMA;
  const r = await fetch(GEMINI_URL(model), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: withSchema ? SYSTEM : `${SYSTEM}\n\nRéponds uniquement en JSON conforme à ce schéma :\n${JSON.stringify(SCHEMA)}` }] },
      contents: [{ role: 'user', parts: [...(image ? [{ inlineData: { mimeType: mediaType, data: image } }] : []), { text: ask }] }],
      generationConfig,
    }),
  });
  const body = await r.json().catch(() => null);
  if (!r.ok) {
    const msg = body?.error?.message ?? '';
    if (r.status === 401 || r.status === 403 || /api key/i.test(msg)) throw new ScanError('no_key', 503);
    if (r.status === 429) throw new ScanError('rate_limited', 429);
    throw new ScanError('api', r.status === 400 ? 400 : 502, `${r.status} ${msg}`.slice(0, 300), r.status);
  }
  const cand = body?.candidates?.[0];
  if (!cand || body?.promptFeedback?.blockReason || cand.finishReason === 'SAFETY') throw new ScanError('refused', 422);
  const text = (cand.content?.parts ?? []).map((p) => p.text ?? '').join('');
  try {
    return JSON.parse(text);
  } catch {
    throw new ScanError('bad_output', 502);
  }
}

// Busy (503) or retired (404) model: try the next one, so a scan rarely fails.
// Measured: 3.5 Flash-Lite answers in 1–4 s; Flash takes 4–24 s and is often overloaded.
const MODELS = [...new Set([GEMINI_MODEL, 'gemini-flash-lite-latest', 'gemini-3.5-flash', 'gemini-flash-latest'])];

/** Free product database lookup (best effort, 2.5 s max): the box barcode often gives the cigar's name. */
async function barcodeName(code) {
  if (!/^\d{8,14}$/.test(code)) return '';
  try {
    const r = await fetch(`https://api.upcitemdb.com/prod/trial/lookup?upc=${code}`, { signal: AbortSignal.timeout(2500) });
    const j = await r.json();
    return j?.items?.[0]?.title ?? '';
  } catch {
    return '';
  }
}

/**
 * image: base64 photo (optional when a barcode is given). barcode: code read on the box.
 */
export async function scanCigar(image, mediaType, barcode = '') {
  const name = barcode ? await barcodeName(barcode) : '';
  const ask = barcode
    ? `Code-barres de la boîte : ${barcode}.${name ? ` Base produits : « ${name} ».` : ''} ${image ? 'Lis le nom imprimé près du code-barres et sur la boîte, puis identifie ce cigare.' : 'Identifie ce cigare à partir de ces informations.'}`
    : 'Identifie ce cigare.';
  let last;
  for (const model of MODELS) {
    try {
      try {
        return { status: 200, body: await callGemini(image, mediaType, true, model, ask) };
      } catch (e) {
        // Older models reject responseJsonSchema: retry once with the schema in the prompt.
        if (e instanceof ScanError && e.upstream === 400) return { status: 200, body: await callGemini(image, mediaType, false, model, ask) };
        throw e;
      }
    } catch (e) {
      last = e;
      if (!(e instanceof ScanError && [404, 500, 503].includes(e.upstream))) throw e;
    }
  }
  throw last;
}

