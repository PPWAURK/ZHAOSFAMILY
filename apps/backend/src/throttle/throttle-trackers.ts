const UNKNOWN_CLIENT = 'unknown';
const MAX_EMAIL_KEY_LENGTH = 254;

type TrackedRequest = {
  ip?: string;
  ips?: string[];
  body?: unknown;
};

/**
 * The caller's address as Express resolved it. The app runs with
 * `trust proxy = 1`, so behind nginx this is the real client, not 127.0.0.1.
 */
export function getClientIp(req: TrackedRequest): string {
  return req.ips?.length ? req.ips[0] : (req.ip ?? UNKNOWN_CLIENT);
}

/** Bucket by address only: the shared per-store backstop. */
export function ipTracker(req: TrackedRequest): string {
  return getClientIp(req);
}

/**
 * Bucket by address AND the account being targeted. Colleagues behind one store
 * WiFi no longer share a login budget, while repeated attempts on a single
 * account from one address are still capped. Requests without a usable email
 * fall back to the plain address.
 */
export function ipAndEmailTracker(req: TrackedRequest): string {
  const ip = getClientIp(req);
  const body = req.body as { email?: unknown } | undefined;
  const email = typeof body?.email === 'string' ? body.email.trim() : '';

  if (!email) {
    return ip;
  }

  return `${ip}|${email.toLowerCase().slice(0, MAX_EMAIL_KEY_LENGTH)}`;
}
