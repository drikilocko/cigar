/** Vercel route: GET /api/photo?brand=…&line=… → { found, image, credit, source } (same as the PC server). */
import { findPhoto } from '../server/photo-core.mjs';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, max-age=86400');
  const r = await findPhoto(req.query?.brand, req.query?.line);
  return res.status(r.status).json(r.body);
}
