/**
 * Vercel serverless route: POST /api/scan { image: <base64>, mediaType }.
 * Same contract as the PC server. Set GEMINI_API_KEY in Vercel → Project → Settings → Environment Variables.
 */
import { guard } from '../server/guard.mjs';
import { ScanError, scanCigar } from '../server/scan-core.mjs';

const MEDIA = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export default async function handler(req, res) {
  if (!guard(req, res, { name: 'scan', max: 20 })) return;
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const body = typeof req.body === 'string' ? safeJson(req.body) : req.body;
  const image = typeof body?.image === 'string' ? body.image.replace(/^data:[^,]+,/, '') : '';
  const mediaType = MEDIA.includes(body?.mediaType) ? body.mediaType : 'image/jpeg';
  const barcode = typeof body?.barcode === 'string' ? body.barcode.replace(/\D/g, '').slice(0, 14) : '';
  if (!image && !barcode) return res.status(400).json({ error: 'no_image' });
  // The app sends a photo resized to 1280 px (a few hundred kB): refuse anything far larger.
  if (image.length > 4_000_000) return res.status(413).json({ error: 'too_big' });
  try {
    const r = await scanCigar(image, mediaType, barcode);
    return res.status(r.status).json(r.body);
  } catch (error) {
    if (error instanceof ScanError) return res.status(error.status).json({ error: error.code, detail: error.detail });
    console.error('[scan]', error);
    return res.status(500).json({ error: 'server' });
  }
}

function safeJson(s) {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}
