/**
 * Simple per-visitor limit for the public API routes (each one costs a database query, a language-model call or a
 * PDF build). It is kept in this server's memory, so on a host that runs several server instances each instance
 * counts separately; put a shared limiter (for example the host's own rate limiting) in front for production.
 *
 * Client address: a client can write anything into x-forwarded-for, but every trusted proxy appends the address it
 * saw to the RIGHT end. So the address is read from the right, skipping TRUSTED_PROXY_HOPS entries' worth of proxies
 * (env, default 1 = one reverse proxy or platform load balancer in front of this server; use 0 only when the server
 * is exposed directly and the header is not set by any proxy). The leftmost values are never trusted. When the
 * header is missing or shorter than the hop count, x-real-ip is used, then a single shared key.
 */
const MAX_KEYS = 5000;

export function trustedHops(raw: string | undefined = process.env.TRUSTED_PROXY_HOPS): number {
  const n = Number.parseInt(raw ?? '', 10);
  return Number.isInteger(n) && n >= 0 && n <= 10 ? n : 1;
}

export function clientKey(headers: Pick<Headers, 'get'>, hops: number = trustedHops()): string {
  if (hops > 0) {
    const parts = (headers.get('x-forwarded-for') ?? '')
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length >= hops) return parts[parts.length - hops];
    const real = headers.get('x-real-ip')?.trim();
    if (real) return real;
  }
  return 'unknown';
}

export function createLimiter(max: number, windowMs: number) {
  // A Map iterates in insertion order; re-inserting a key on every hit keeps the least recently seen first.
  const hits = new Map<string, number[]>();
  return function limited(req: Request): boolean {
    const key = clientKey(req.headers);
    const now = Date.now();
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    recent.push(now);
    hits.delete(key);
    hits.set(key, recent);
    while (hits.size > MAX_KEYS) {
      const oldest = hits.keys().next().value;
      if (oldest === undefined) break;
      hits.delete(oldest);
    }
    return recent.length > max;
  };
}
