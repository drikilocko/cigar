#!/usr/bin/env node
/**
 * Sea Cave — local "PC mode" server.
 *
 *   npm run pc          build the web app, then serve it + the AI scan API, and open the browser
 *   npm run pc:serve    serve the existing build only
 *
 * Serves the static web export (dist/) and one API route:
 *   POST /api/scan  { image: <base64 JPEG/PNG/WebP>, mediaType: "image/jpeg" }
 *   → identifies the cigar in the photo with Google Gemini (vision + JSON output).
 *
 * Credentials: never in the app. The server reads GEMINI_API_KEY from the
 * environment or from vitola/.env.
 * Later this route moves to a Supabase Edge Function with the same contract.
 */
import { lookupUpc } from '../server/upc-core.mjs';
import { previewLink } from '../server/link-core.mjs';
import { webpOf } from '../server/img-core.mjs';
import { findPhoto } from '../server/photo-core.mjs';
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { exec } from 'node:child_process';
import { extname, join, normalize, dirname } from 'node:path';
import { networkInterfaces } from 'node:os';
import { brotliCompressSync, gzipSync, constants as zc } from 'node:zlib';
import { fileURLToPath } from 'node:url';


const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 5055);
const OPEN = process.argv.includes('--open');

// .env (optional): GEMINI_API_KEY=...  (GEMINI_MODEL to override the model)
try {
  process.loadEnvFile(join(ROOT, '.env'));
} catch {
  /* no .env: fine */
}

import { ScanError, scanCigar } from '../server/scan-core.mjs';
import { AssistantError, askAssistant } from '../server/assistant-core.mjs';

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

async function handleAssistant(req, res) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS);
    return res.end();
  }
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'method' });
  try {
    const payload = JSON.parse(await readBody(req, 512 * 1024));
    return sendJson(res, 200, await askAssistant(payload?.messages, payload?.context));
  } catch (e) {
    if (e instanceof AssistantError) return sendJson(res, e.status, { error: e.code, detail: e.detail });
    if (e instanceof SyntaxError) return sendJson(res, 400, { error: 'bad_request' });
    console.error('[assistant]', e);
    return sendJson(res, 500, { error: 'server' });
  }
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
  const barcode = typeof payload?.barcode === 'string' ? payload.barcode.replace(/\D/g, '').slice(0, 14) : '';
  if (!image && !barcode) return sendJson(res, 400, { error: 'no_image' });

  try {
    const r = await scanCigar(image, mediaType, barcode);
    return sendJson(res, r.status, r.body);
  } catch (error) {
    if (error instanceof ScanError) return sendJson(res, error.status, { error: error.code, detail: error.detail });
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
  if (url.pathname === '/api/assistant') return handleAssistant(req, res);
  if (url.pathname === '/api/upc') return lookupUpc(url.searchParams.get('code')).then((r) => sendJson(res, r.status, r.body));
  if (url.pathname === '/api/link') return previewLink(url.searchParams.get('url')).then((r) => sendJson(res, r.status, r.body));
  if (url.pathname === '/api/img')
    return webpOf(url.searchParams.get('url')).then((r) => {
      if (r.status !== 200) return sendJson(res, r.status, { error: r.error });
      res.writeHead(200, { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=604800', ...CORS });
      res.end(r.body);
    });
  if (url.pathname === '/api/photo') return findPhoto(url.searchParams.get('brand'), url.searchParams.get('line')).then((r) => sendJson(res, r.status, r.body));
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
  const hasKey = Boolean(process.env.GEMINI_API_KEY);
  console.log(`\n  Sea Cave — mode PC\n`);
  console.log(`  Sur ce PC      http://localhost:${PORT}`);
  if (lan) console.log(`  Sur le réseau  http://${lan}:${PORT}   (téléphone sur le même Wi-Fi)`);
  console.log(`  Scan IA        ${hasKey ? 'activé' : 'clé absente : ajoutez GEMINI_API_KEY dans vitola/.env'}`);
  console.log(`  Relais Claude  ${process.env.ANTHROPIC_API_KEY ? 'activé' : 'clé absente : ajoutez ANTHROPIC_API_KEY dans vitola/.env'}`);
  console.log(`  Assistant IA   ${process.env.OPENAI_API_KEY ? 'activé' : 'clé absente : ajoutez OPENAI_API_KEY dans vitola/.env'}\n`);
  if (OPEN) {
    const cmd = process.platform === 'win32' ? `start "" "http://localhost:${PORT}"` : process.platform === 'darwin' ? `open http://localhost:${PORT}` : `xdg-open http://localhost:${PORT}`;
    exec(cmd);
  }
});
