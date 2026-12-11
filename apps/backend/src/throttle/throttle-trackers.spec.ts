import { getClientIp, ipAndEmailTracker, ipTracker } from './throttle-trackers';

describe('throttle trackers', () => {
  describe('getClientIp', () => {
    it('prefers the first forwarded address when the proxy chain is known', () => {
      expect(
        getClientIp({ ip: '10.0.0.1', ips: ['203.0.113.5', '10.0.0.1'] }),
      ).toBe('203.0.113.5');
    });

    it('falls back to req.ip when there is no forwarded chain', () => {
      expect(getClientIp({ ip: '203.0.113.9', ips: [] })).toBe('203.0.113.9');
    });

    it('returns a stable placeholder when no address is available', () => {
      expect(getClientIp({})).toBe('unknown');
    });
  });

  describe('ipTracker', () => {
    it('keys purely on the client IP', () => {
      expect(ipTracker({ ip: '203.0.113.5', body: { email: 'a@b.com' } })).toBe(
        '203.0.113.5',
      );
    });
  });

  describe('ipAndEmailTracker', () => {
    it('separates accounts that share one store IP', () => {
      const first = ipAndEmailTracker({
        ip: '203.0.113.5',
        body: { email: 'alice@example.com' },
      });
      const second = ipAndEmailTracker({
        ip: '203.0.113.5',
        body: { email: 'bob@example.com' },
      });

      expect(first).not.toBe(second);
    });

    it('treats the same account with different casing and spaces as one bucket', () => {
      const first = ipAndEmailTracker({
        ip: '203.0.113.5',
        body: { email: 'Alice@Example.com ' },
      });
      const second = ipAndEmailTracker({
        ip: '203.0.113.5',
        body: { email: 'alice@example.com' },
      });

      expect(first).toBe(second);
    });

    it('keeps the same account from different IPs in different buckets', () => {
      const first = ipAndEmailTracker({
        ip: '203.0.113.5',
        body: { email: 'alice@example.com' },
      });
      const second = ipAndEmailTracker({
        ip: '203.0.113.6',
        body: { email: 'alice@example.com' },
      });

      expect(first).not.toBe(second);
    });

    it.each([
      ['no body', {}],
      ['no email', { body: {} }],
      ['non-string email', { body: { email: { $ne: 1 } } }],
      ['blank email', { body: { email: '   ' } }],
    ])(
      'falls back to the plain IP when the request has %s',
      (_label, extra) => {
        expect(ipAndEmailTracker({ ip: '203.0.113.5', ...extra })).toBe(
          '203.0.113.5',
        );
      },
    );

    it('bounds the key length so oversized emails cannot bloat the store', () => {
      const tracker = ipAndEmailTracker({
        ip: '203.0.113.5',
        body: { email: `${'a'.repeat(5000)}@example.com` },
      });

      expect(tracker.length).toBeLessThanOrEqual(300);
    });
  });
});
