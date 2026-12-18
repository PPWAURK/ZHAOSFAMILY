import { sanitizeAuditMetadata } from './audit-metadata';

describe('sanitizeAuditMetadata', () => {
  it('keeps plain values', () => {
    expect(
      sanitizeAuditMetadata({ roleNames: ['admin', 'viewer'], count: 2 }),
    ).toEqual({ roleNames: ['admin', 'viewer'], count: 2 });
  });

  it.each([
    'password',
    'newPassword',
    'currentPassword',
    'token',
    'accessToken',
    'refreshToken',
    'authorization',
    'secret',
    'apiKey',
    'api_key',
    'passwordHash',
    'verificationCode',
    'code',
  ])('redacts the value of %s', (key) => {
    const result = sanitizeAuditMetadata({ [key]: 'sensitive-value' });

    expect(result).toEqual({ [key]: '[redacted]' });
  });

  it('redacts nested sensitive keys and keys inside arrays', () => {
    expect(
      sanitizeAuditMetadata({
        user: { name: 'A', password: 'x' },
        items: [{ token: 'y', id: 1 }],
      }),
    ).toEqual({
      user: { name: 'A', password: '[redacted]' },
      items: [{ token: '[redacted]', id: 1 }],
    });
  });

  it('shortens very long strings', () => {
    const result = sanitizeAuditMetadata({ note: 'x'.repeat(2000) });

    expect(String(result.note).length).toBeLessThan(600);
    expect(String(result.note)).toContain('truncated');
  });

  it('does not recurse forever on deep or circular structures', () => {
    const circular: Record<string, unknown> = { name: 'loop' };
    circular.self = circular;

    expect(() => sanitizeAuditMetadata(circular)).not.toThrow();
  });

  it('replaces an oversized payload with a marker', () => {
    const big = Object.fromEntries(
      Array.from({ length: 400 }, (_, i) => [`k${i}`, 'y'.repeat(400)]),
    );

    expect(sanitizeAuditMetadata(big)).toEqual({ truncated: true });
  });

  it('does not mutate its input', () => {
    const input = { password: 'x', nested: { token: 'y' } };

    sanitizeAuditMetadata(input);

    expect(input).toEqual({ password: 'x', nested: { token: 'y' } });
  });

  it('turns bigint and Date into JSON-safe values', () => {
    expect(
      sanitizeAuditMetadata({
        id: BigInt(5),
        at: new Date('2026-12-18T10:00:00Z'),
      }),
    ).toEqual({ id: '5', at: '2026-12-18T10:00:00.000Z' });
  });
});
