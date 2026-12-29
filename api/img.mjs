/** Vercel route: GET /api/img?url=… → the photo as a light WebP (same as the PC server). */
import { guard } from '../server/guard.mjs';
import { webpOf } from '../server/img-core.mjs';

export default async function handler(req, res) {
  if (!guard(req, res, { name: 'img', max: 120 })) return;
  const r = await webpOf(req.query?.url);
  if (r.status !== 200) return res.status(r.status).json({ error: r.error });
  res.setHeader('Content-Type', 'image/webp');
  res.setHeader('Cache-Control', 'public, max-age=604800');
  return res.status(200).send(r.body);
}
