import { Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  ThrottlerGuard,
  type ThrottlerModuleOptions,
  type ThrottlerStorage,
} from '@nestjs/throttler';
import { AuthService } from '../auth/auth.service';
import { parseBearerToken } from '../auth/auth-token.utils';
import { getClientIp } from './throttle-trackers';

type TrackedRequest = Parameters<typeof getClientIp>[0] & {
  headers?: { authorization?: string };
};

/**
 * Rate limiting that counts signed-in people by account instead of by IP.
 *
 * A restaurant's staff all reach the API through one WiFi address, so a pure
 * per-IP budget makes a 25-person store fight over 100 requests a minute. When
 * the request carries a validly signed token the bucket is `user:<id>`;
 * anonymous or invalid callers still fall back to their address.
 */
@Injectable()
export class UserAwareThrottlerGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storageService: ThrottlerStorage,
    reflector: Reflector,
    private readonly authService: AuthService,
  ) {
    super(options, storageService, reflector);
  }

  protected override getTracker(req: Record<string, unknown>): Promise<string> {
    const request = req as TrackedRequest;
    const token = parseBearerToken(request.headers?.authorization);
    const userId = token
      ? this.authService.getAccessTokenSubject(token)
      : undefined;

    return Promise.resolve(userId ? `user:${userId}` : getClientIp(request));
  }
}
