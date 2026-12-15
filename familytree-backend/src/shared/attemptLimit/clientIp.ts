import { isIP } from 'net';

/**
 * The visitor's network address, used as the "device" for the attempt limit and in the admin audit log.
 *
 * On Render, requests pass through Cloudflare, Render's proxy and (for the website and admin console)
 * the static site's /api rewrite, so the socket address is a proxy shared by everyone. We take the
 * left-most valid address in X-Forwarded-For instead: the address closest to the visitor. Browsers
 * cannot set that header, so normal visitors are always counted correctly. A script could set it to
 * dodge this limit; the per-account lock (10 wrong passwords, 15 minutes) still protects accounts.
 * Trusting a fixed number of proxy hops was not used: if the count is wrong, every visitor would share
 * one address and five tries anywhere would lock everyone out.
 */
export function clientIp(req: { headers?: Record<string, any>; ip?: string; socket?: { remoteAddress?: string } }): string {
  const header = req.headers?.['x-forwarded-for'];
  const raw = Array.isArray(header) ? header.join(',') : header;
  if (typeof raw === 'string') {
    for (const part of raw.split(',')) {
      const ip = part.trim();
      if (isIP(ip)) return normalise(ip);
    }
  }
  return normalise(req.ip || req.socket?.remoteAddress || 'unknown');
}

/** "::ffff:1.2.3.4" and "1.2.3.4" are the same visitor. */
function normalise(ip: string): string {
  return ip.startsWith('::ffff:') && isIP(ip.slice(7)) === 4 ? ip.slice(7) : ip;
}
