/** Vercel route: GET /api/link?url=… → { found, title, heading, site, description, image } (same as the PC server). */
import { previewLink } from '../server/link-core.mjs';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, max-age=86400');
  const r = await previewLink(req.query?.url);
  return res.status(r.status).json(r.body);
}
