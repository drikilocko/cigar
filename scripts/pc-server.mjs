#!/usr/bin/env node
/**
 * Sea Cave — local "PC mode" server.
 *
 *   npm run pc          build the web app, then serve it + the AI scan API, and open the browser
 *   npm run pc:serve    serve the existing build only
 *
 * Serves the static web export (dist/) and one API route:
 *   POST /api/scan  { image: <base64 JPEG/PNG/WebP>, mediaType: "image/jpeg" }
 *   → identifies the cigar in the photo with Claude (vision + structured JSON output).
 *
 * Credentials: never in the app. The server reads ANTHROPIC_API_KEY from the
 * environment or from vitola/.env (or an `ant auth login` profile).
 * Later this route moves to a Supabase Edge Function with the same contract.
 */
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { exec } from 'node:child_process';
import { extname, join, normalize, dirname } from 'node:path';
import { networkInterfaces } from 'node:os';
import { brotliCompressSync, gzipSync, constants as zc } from 'node:zlib';
import { fileURLToPath } from 'node:url';

import Anthropic from '@anthropic-ai/sdk';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 5055);
const OPEN = process.argv.includes('--open');

// .env (optional): ANTHROPIC_API_KEY=...
try {
  process.loadEnvFile(join(ROOT, '.env'));
} catch {
  /* no .env: fine */
}

/* ------------------------------------------------------------------ catalog */

// Small summary of the in-app catalog, so the model can return the matching id.
function loadCatalog() {
  try {
    const src = readFileSync(join(ROOT, 'src/data/catalog.ts'), 'utf8');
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
    'wrapper', 'wrapperShade', 'binder', 'filler', 'strength', 'flavors', 'pairings', 'priceEstimate',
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
    priceEstimate: { type: 'number', description: 'typical retail price per cigar in EUR, 0 if unknown' },
    description: { type: 'string', description: '2-3 sentences in French' },
    tips: { type: 'string', description: 'if not identified or low confidence: how to retake the photo (French), else ""' },
  },
};

const SYSTEM = `Tu es l'expert tabac de l'app Sea Cave. On t'envoie la photo d'un cigare (bague, boîte ou cigare entier).
Identifie la marque, la ligne et le format à partir de la bague, des couleurs, du logo et de la forme.
Renvoie les caractéristiques typiques de ce cigare (origine, cape/sous-cape/tripe, force, arômes, prix moyen en euros).
Si la photo ne permet pas d'identifier la marque avec une confiance raisonnable, mets identified=false, donne ta meilleure hypothèse si tu en as une et explique dans "tips" comment refaire la photo (bague face à l'objectif, bonne lumière, net).
N'invente pas de fausses précisions : laisse lengthIn/ringGauge à 0 si tu ne sais pas.
Tout le texte est en français.

Catalogue de l'app (renvoie catalogId uniquement si c'est exactement ce cigare, même format) :
${CATALOG.map((c) => `- ${c.id}: ${c.name}`).join('\n')}`;

let client;
function getClient() {
  client ??= new Anthropic(); // ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN or an `ant auth login` profile
  return client;
}

async function scanCigar(image, mediaType) {
  const response = await getClient().beta.messages.create({
    model: 'claude-opus-5-6',
    max_tokens: 4000,
    // Low effort: identification is a single quick look; keeps the scan fast.
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    // If a request is declined by a safety classifier, the API retries on a fallback model.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: SYSTEM,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: mediaType, data: image } },
          { type: 'text', text: 'Identifie ce cigare.' },
        ],
      },
    ],
  });

  if (response.stop_reason === 'refusal') return { status: 422, body: { error: 'refused' } };
  if (response.stop_reason !== 'end_turn') return { status: 502, body: { error: 'incomplete', detail: response.stop_reason } };
  const text = response.content.find((b) => b.type === 'text')?.text ?? '';
  try {
    return { status: 200, body: JSON.parse(text) };
  } catch {
    return { status: 502, body: { error: 'bad_output' } };
  }
}

/* ------------------------------------------------------------------ http */

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json',
};

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS });
  res.end(JSON.stringify(body));
}

function readBody(req, limit = 12 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(Object.assign(new Error('too_large'), { status: 413 }));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function handleScan(req, res) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS);
    return res.end();
  }
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'method' });
  let payload;
  try {
    payload = JSON.parse(await readBody(req));
  } catch (e) {
    return sendJson(res, e.status ?? 400, { error: e.status === 413 ? 'too_large' : 'bad_request' });
  }
  const image = typeof payload?.image === 'string' ? payload.image.replace(/^data:[^,]+,/, '') : '';
  const mediaType = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(payload?.mediaType) ? payload.mediaType : 'image/jpeg';
  if (!image) return sendJson(res, 400, { error: 'no_image' });

  try {
    const r = await scanCigar(image, mediaType);
    return sendJson(res, r.status, r.body);
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) return sendJson(res, 503, { error: 'no_key' });
    if (error instanceof Anthropic.RateLimitError) return sendJson(res, 429, { error: 'rate_limited' });
    if (error instanceof Anthropic.BadRequestError) return sendJson(res, 400, { error: 'bad_image', detail: error.message });
    if (error instanceof Anthropic.APIError) return sendJson(res, 502, { error: 'api', detail: `${error.status}` });
    // Missing credentials surface as a plain Error from the client constructor/request.
    if (/api key|apiKey|credentials|auth/i.test(String(error?.message))) return sendJson(res, 503, { error: 'no_key' });
    console.error('[scan]', error);
    return sendJson(res, 500, { error: 'server' });
  }
}

/** Static export lookup: exact file, .html, /index.html, then dynamic [param].html templates, then SPA root. */
function resolveFile(urlPath) {
  const clean = normalize(decodeURIComponent(urlPath)).replace(/^([/\\])+/, '');
  if (clean.startsWith('..')) return null;
  const base = join(DIST, clean);
  const candidates = [base, `${base}.html`, join(base, 'index.html')];
  for (const c of candidates) if (existsSync(c) && statSync(c).isFile()) return c;
  // dynamic route: /cigar/abc -> dist/cigar/[id].html
  const dir = dirname(base);
  if (existsSync(dir) && statSync(dir).isDirectory()) {
    const tpl = readdirSync(dir).find((f) => /^\[[^\]]+\]\.html$/.test(f));
    if (tpl) return join(dir, tpl);
  }
  return join(DIST, 'index.html');
}

/** Addresses a phone on the same network can open (Wi-Fi / Ethernet first, virtual adapters last). */
function lanUrls() {
  const out = [];
  for (const [name, list] of Object.entries(networkInterfaces())) {
    for (const i of list ?? []) {
      if (i.family !== 'IPv4' || i.internal) continue;
      const virtual = /vEthernet|VirtualBox|VMware|Hyper-V|WSL|Docker|Loopback|tun|tap|vpn|wg/i.test(name);
      const privateLan = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address);
      out.push({ url: `http://${i.address}:${PORT}`, name, score: (virtual ? -10 : 0) + (/Wi-?Fi|WLAN|Wireless|Ethernet|^en\d|^eth\d|^wlan/i.test(name) ? 4 : 0) + (privateLan ? 1 : 0) });
    }
  }
  return out.sort((a, b) => b.score - a.score).map(({ url, name }) => ({ url, name }));
}

const COMPRESSIBLE = new Set(['.js', '.css', '.html', '.json', '.svg', '.map', '.txt', '.webmanifest']);
const zcache = new Map();
function pickEncoding(accept = '') {
  if (/\bbr\b/.test(accept)) return 'br';
  if (/\bgzip\b/.test(accept)) return 'gzip';
  return null;
}
function compressed(file, enc) {
  const { mtimeMs, size } = statSync(file);
  const key = `${enc}:${file}`;
  const hit = zcache.get(key);
  if (hit && hit.mtimeMs === mtimeMs && hit.size === size) return hit.body;
  const raw = readFileSync(file);
  const body = enc === 'br'
    ? brotliCompressSync(raw, { params: { [zc.BROTLI_PARAM_QUALITY]: 9, [zc.BROTLI_PARAM_SIZE_HINT]: raw.length } })
    : gzipSync(raw, { level: 9 });
  zcache.set(key, { mtimeMs, size, body });
  return body;
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/scan') return handleScan(req, res);
  if (url.pathname === '/api/health') return sendJson(res, 200, { ok: true });
  if (url.pathname === '/api/lan') return sendJson(res, 200, { port: PORT, urls: lanUrls() });

  if (!existsSync(DIST)) {
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Pas de build web. Lancez : npm run pc');
  }
  const file = resolveFile(url.pathname);
  if (!file) {
    res.writeHead(404);
    return res.end();
  }
  const ext = extname(file);
  const immutable = file.includes(`${join('_expo', 'static')}`) || file.includes(join('assets', ''));
  const headers = {
    'Content-Type': TYPES[ext] ?? 'application/octet-stream',
    'Cache-Control': ext === '.html' || file.endsWith('sw.js') ? 'no-cache' : immutable ? 'public, max-age=31536000, immutable' : 'public, max-age=3600',
    Vary: 'Accept-Encoding',
  };
  // Text files are sent compressed (the 2 MB JS bundle becomes ~500 KB): the phone on Wi-Fi starts much sooner.
  const enc = COMPRESSIBLE.has(ext) ? pickEncoding(req.headers['accept-encoding']) : null;
  if (enc) {
    try {
      const body = compressed(file, enc);
      res.writeHead(200, { ...headers, 'Content-Encoding': enc, 'Content-Length': body.length });
      return res.end(body);
    } catch {
      /* file swapped mid-build: fall through to the plain stream */
    }
  }
  res.writeHead(200, headers);
  // The auto-build may be swapping dist/ at this very moment: never crash, just retry later.
  createReadStream(file)
    .on('error', () => {
      if (!res.headersSent) res.writeHead(503, { 'Retry-After': '2' });
      res.end();
    })
    .pipe(res);
});

server.listen(PORT, '0.0.0.0', () => {
  const lan = lanUrls()[0]?.url.replace(/^http:\/\/|:\d+$/g, '');
  const hasKey = Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
  console.log(`\n  Sea Cave — mode PC\n`);
  console.log(`  Sur ce PC      http://localhost:${PORT}`);
  if (lan) console.log(`  Sur le réseau  http://${lan}:${PORT}   (téléphone sur le même Wi-Fi)`);
  console.log(`  Scan IA        ${hasKey ? 'activé' : 'clé absente : ajoutez ANTHROPIC_API_KEY dans vitola/.env'}\n`);
  if (OPEN) {
    const cmd = process.platform === 'win32' ? `start "" "http://localhost:${PORT}"` : process.platform === 'darwin' ? `open http://localhost:${PORT}` : `xdg-open http://localhost:${PORT}`;
    exec(cmd);
  }
});
