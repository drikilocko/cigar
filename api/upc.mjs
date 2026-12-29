/** Vercel route: GET /api/upc?code=… → { found, title, brand, image } (same as the PC server). */
import { guard } from '../server/guard.mjs';
import { lookupUpc } from '../server/upc-core.mjs';

export default async function handler(req, res) {
  if (!guard(req, res, { name: 'upc', max: 60 })) return;
  res.setHeader('Cache-Control', 'public, max-age=86400');
  const r = await lookupUpc(req.query?.code);
  return res.status(r.status).json(r.body);
}
