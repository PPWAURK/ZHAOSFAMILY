import { BadRequestException } from '@nestjs/common';
import { createPlatformMonthRange } from '../analytics/platform-month-range';

const PARIS_TIME_ZONE = 'Europe/Paris';
const MIN_YEAR = 2020;
const MAX_YEAR = 2100;

const parisDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: PARIS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** YYYY-MM-DD of an instant in Paris time. */
export function toParisDate(date: Date): string {
  return parisDateFormatter.format(date);
}

/** YYYY-MM of an instant in Paris time. */
export function toParisMonth(date: Date): string {
  return toParisDate(date).slice(0, 7);
}

export type YearRange = { year: number; gte: Date; lt: Date };

/** [1 Jan, next 1 Jan) of a year, in Paris time. */
export function createParisYearRange(year: number): YearRange {
  if (!Number.isInteger(year) || year < MIN_YEAR || year > MAX_YEAR) {
    throw new BadRequestException('YEAR_INVALID');
  }
  return {
    year,
    gte: createPlatformMonthRange(`${year}-01`).startsAt,
    lt: createPlatformMonthRange(`${year + 1}-01`).startsAt,
  };
}

/**
 * Business date stored for a whole-month entry: the 1st at 12:00 UTC, which
 * is the 1st in Paris too and therefore inside that month's range.
 */
export function monthEntryDate(month: string, now: Date = new Date()): Date {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new BadRequestException('MONTH_INVALID');
  }
  if (month > toParisMonth(now)) {
    throw new BadRequestException('MONTH_IN_FUTURE');
  }
  return new Date(`${month}-01T12:00:00.000Z`);
}
