import { BadRequestException } from '@nestjs/common';
import {
  createParisYearRange,
  monthEntryDate,
  toParisMonth,
} from './inventory-dates';

describe('inventory dates', () => {
  it('builds the year range on Paris midnight (UTC+1 in winter)', () => {
    const range = createParisYearRange(2026);
    expect(range.gte.toISOString()).toBe('2025-12-31T23:00:00.000Z');
    expect(range.lt.toISOString()).toBe('2026-12-31T23:00:00.000Z');
  });

  it('rejects a year outside the supported window', () => {
    expect(() => createParisYearRange(1999)).toThrow(BadRequestException);
  });

  it('assigns a late-evening UTC instant to the next Paris month', () => {
    expect(toParisMonth(new Date('2026-03-31T22:30:00.000Z'))).toBe('2026-04');
  });

  it('stores whole-month entries on the 1st at noon UTC', () => {
    const now = new Date('2026-12-03T10:00:00.000Z');
    expect(monthEntryDate('2026-04', now).toISOString()).toBe(
      '2026-04-01T12:00:00.000Z',
    );
  });

  it('refuses future months and malformed months', () => {
    const now = new Date('2026-12-03T10:00:00.000Z');
    expect(() => monthEntryDate('2027-01', now)).toThrow('MONTH_IN_FUTURE');
    expect(() => monthEntryDate('2026-13', now)).toThrow('MONTH_INVALID');
  });
});
