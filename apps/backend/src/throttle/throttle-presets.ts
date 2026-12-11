import { Throttle } from '@nestjs/throttler';
import { ipAndEmailTracker } from './throttle-trackers';

const ONE_MINUTE_MS = 60_000;

type ThrottleByAccountLimits = {
  /** Attempts per minute against one account from one address. */
  perAccount: number;
  /** Attempts per minute from one address across all accounts. */
  perAddress: number;
};

/**
 * For unauthenticated account endpoints (login, register, password reset).
 * Staff in one store share an IP, so the strict budget is per (IP, email); a
 * looser per-IP cap still stops one address from spraying many accounts.
 */
export function ThrottleByAccount(
  limits: ThrottleByAccountLimits,
): MethodDecorator & ClassDecorator {
  return Throttle({
    default: {
      ttl: ONE_MINUTE_MS,
      limit: limits.perAccount,
      getTracker: ipAndEmailTracker,
    },
    ip: { ttl: ONE_MINUTE_MS, limit: limits.perAddress },
  });
}
