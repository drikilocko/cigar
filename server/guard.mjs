/**
 * Protection of the paid API routes (Gemini, OpenAI, Claude, Google Search) against outside use.
 * The keys never leave the server, but anyone who finds the URL could otherwise call /api/scan or
 * /api/assistant in a loop and spend the credits. Two checks:
 * 1. Origin: a browser request must come from this app's own site (or ALLOWED_ORIGINS, comma-separated).
 *    The native app sends no Origin header, so it passes this check.
 * 2. Rate limit per IP address (memory of the running instance: best effort on Vercel, where several
 *    instances may run; add a Vercel Firewall rate-limit rule and spend caps at each provider too).
 */
const hits = new Map();

function clientIp(req) {
  const h = req.headers ?? {};
  const fwd = h['x-vercel-forwarded-for'] || h['x-forwarded-for'] || h['x-real-ip'] || '';
  return String(fwd).split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
}

function originAllowed(req) {
  const origin = req.headers?.origin;
  if (!origin) return true;
  const host = req.headers?.['x-forwarded-host'] || req.headers?.host;
  const allowed = new Set(
    String(process.env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );
  if (host) {
    allowed.add(`https://${host}`);
    allowed.add(`http://${host}`);
  }
  return allowed.has(origin);
}

/** Returns true when the request may go on; otherwise it has already answered 403 or 429. */
export function guard(req, res, { name, max, windowMs = 10 * 60_000 }) {
  if (!originAllowed(req)) {
    res.status(403).json({ error: 'forbidden' });
    return false;
  }
  const now = Date.now();
  const key = `${name}:${clientIp(req)}`;
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    res.setHeader('Retry-After', String(Math.ceil((windowMs - (now - recent[0])) / 1000)));
    res.status(429).json({ error: 'rate_limited' });
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return true;
}
