import type { ThrottlerOptions } from '@nestjs/throttler';
import { ipTracker } from './throttle-trackers';

const ONE_MINUTE_MS = 60_000;

/** Requests per minute for one signed-in account (or one anonymous address). */
export const DEFAULT_LIMIT_PER_MINUTE = 100;

/**
 * Requests per minute for one address across every account behind it. This is
 * a flood backstop, deliberately far above what a 25-person store produces.
 */
export const ADDRESS_LIMIT_PER_MINUTE = 1000;

export const THROTTLER_OPTIONS: ThrottlerOptions[] = [
  { name: 'default', ttl: ONE_MINUTE_MS, limit: DEFAULT_LIMIT_PER_MINUTE },
  {
    name: 'ip',
    ttl: ONE_MINUTE_MS,
    limit: ADDRESS_LIMIT_PER_MINUTE,
    getTracker: ipTracker,
  },
];
