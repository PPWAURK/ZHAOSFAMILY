import { ForbiddenException } from '@nestjs/common';
import { HoldingAnalyticsGuard } from './holding-analytics.guard';

function contextFor(jobRole: string | null) {
  return {
    switchToHttp: () => ({ getRequest: () => ({ user: { jobRole } }) }),
  } as never;
}

describe('HoldingAnalyticsGuard', () => {
  const guard = new HoldingAnalyticsGuard();

  it('accepts holding among multiple roles', () => {
    expect(guard.canActivate(contextFor('regional-manager, holding'))).toBe(
      true,
    );
  });

  it('accepts holding regardless of case and spacing', () => {
    expect(guard.canActivate(contextFor('  HOLDING '))).toBe(true);
  });

  it('rejects an empty job role', () => {
    expect(() => guard.canActivate(contextFor(null))).toThrow(
      ForbiddenException,
    );
    expect(() => guard.canActivate(contextFor(''))).toThrow(ForbiddenException);
  });

  it('rejects a request without an authenticated user', () => {
    const noUser = {
      switchToHttp: () => ({ getRequest: () => ({}) }),
    } as never;

    expect(() => guard.canActivate(noUser)).toThrow(ForbiddenException);
  });

  it('rejects non-holding roles', () => {
    expect(() => guard.canActivate(contextFor('store-manager'))).toThrow(
      ForbiddenException,
    );
  });
});
