import { UnauthorizedException } from '@nestjs/common';
import { ReviewsPipelineTokenGuard } from './reviews-pipeline-token.guard';

function contextWith(authorization?: string) {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ headers: { authorization } }),
    }),
  };
}

describe('ReviewsPipelineTokenGuard', () => {
  it('allows the configured bearer token', () => {
    const guard = new ReviewsPipelineTokenGuard({
      get: jest.fn().mockReturnValue('pipeline-token'),
    } as never);

    expect(
      guard.canActivate(contextWith('Bearer pipeline-token') as never),
    ).toBe(true);
  });

  it('rejects a missing, wrong or unconfigured token', () => {
    const guard = new ReviewsPipelineTokenGuard({
      get: jest.fn().mockReturnValue('pipeline-token'),
    } as never);
    const unconfigured = new ReviewsPipelineTokenGuard({
      get: jest.fn().mockReturnValue(undefined),
    } as never);

    expect(() => guard.canActivate(contextWith() as never)).toThrow(
      UnauthorizedException,
    );
    expect(() =>
      guard.canActivate(contextWith('Bearer nope') as never),
    ).toThrow(UnauthorizedException);
    expect(() =>
      unconfigured.canActivate(contextWith('Bearer pipeline-token') as never),
    ).toThrow(UnauthorizedException);
  });
});
