/** Vercel route: GET /api/photo?brand=…&line=… → { found, image, credit, source } (same as the PC server). */
import { guard } from '../server/guard.mjs';
import { findPhoto } from '../server/photo-core.mjs';

export default async function handler(req, res) {
  if (!guard(req, res, { name: 'photo', max: 60 })) return;
  const r = await findPhoto(req.query?.brand, req.query?.line);
  // Keep found photos a day; a miss only 10 minutes, so a new photo shows up soon.
  res.setHeader('Cache-Control', r.body?.found ? 'public, max-age=86400' : 'public, max-age=600');
  return res.status(r.status).json(r.body);
}
