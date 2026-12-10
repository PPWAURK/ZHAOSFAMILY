import { buildInsights, type InsightRow } from './google-reviews.insights';

const base: InsightRow = {
  storeId: 'ZHAO-001',
  rating: 5,
  reviewCreatedAt: null,
  hasReply: false,
  status: null,
  catService: null,
  catAmbiance: null,
  catQualite: null,
  catHygiene: null,
  catSecuriteAlimentaire: null,
  catIndisponible: null,
};

describe('buildInsights', () => {
  it('counts the star spread per store', () => {
    const result = buildInsights([
      { ...base, rating: 5 },
      { ...base, rating: 5 },
      { ...base, rating: 1 },
      { ...base, storeId: 'ZHAO-002', rating: 4 },
    ]);

    expect(result.ratingDistribution).toEqual([
      { storeId: 'ZHAO-001', counts: [1, 0, 0, 0, 2] },
      { storeId: 'ZHAO-002', counts: [0, 0, 0, 1, 0] },
    ]);
  });

  it('counts ratings per store and 25th-to-25th cycle', () => {
    const result = buildInsights([
      {
        ...base,
        rating: 2,
        reviewCreatedAt: new Date('2026-10-31T23:30:00Z'),
      },
      { ...base, rating: 2, reviewCreatedAt: new Date('2026-11-05T10:00:00Z') },
      { ...base, rating: 5, reviewCreatedAt: new Date('2026-11-06T10:00:00Z') },
    ]);

    expect(result.ratingByMonth).toEqual([
      { month: '2026-10', storeId: base.storeId, counts: [0, 2, 0, 0, 1] },
    ]);
  });

  it('puts the 25th (Paris) in the new cycle only', () => {
    const result = buildInsights([
      // 24 Nov 23:59 in Paris: still the October cycle.
      { ...base, rating: 1, reviewCreatedAt: new Date('2026-11-24T22:59:00Z') },
      // 25 Nov 00:00 in Paris: the November cycle.
      { ...base, rating: 3, reviewCreatedAt: new Date('2026-11-24T23:00:00Z') },
    ]);

    expect(result.ratingByMonth).toEqual([
      { month: '2026-10', storeId: base.storeId, counts: [1, 0, 0, 0, 0] },
      { month: '2026-11', storeId: base.storeId, counts: [0, 0, 1, 0, 0] },
    ]);
  });

  it('names an early-January review after the December cycle', () => {
    const result = buildInsights([
      { ...base, reviewCreatedAt: new Date('2027-01-24T12:00:00Z') },
    ]);

    expect(result.ratingByMonth[0].month).toBe('2026-12');
  });

  it('tracks handling and categories for negative reviews only, by cycle', () => {
    const result = buildInsights([
      {
        ...base,
        rating: 2,
        // 23:30 UTC on 24 Oct is already 25 Oct in Paris.
        reviewCreatedAt: new Date('2026-10-24T23:30:00Z'),
        hasReply: true,
        status: 'Traité',
        catService: 1,
        catHygiene: 1,
      },
      { ...base, rating: 5, reviewCreatedAt: new Date('2026-11-02T10:00:00Z') },
    ]);

    expect(result.handling).toEqual([
      { storeId: 'ZHAO-001', negatives: 1, handled: 1, replied: 1 },
    ]);
    expect(result.categoryByMonth).toHaveLength(1);
    expect(result.categoryByMonth[0]).toMatchObject({
      month: '2026-10',
      storeId: 'ZHAO-001',
      byCategory: { SERVICE: 1, HYGIENE: 1, QUALITE: 0 },
    });
  });

  it('bins weekday and hour in Paris time with Monday first', () => {
    // Monday 2026-11-02 22:15 UTC = 23:15 in Paris (CET).
    const result = buildInsights([
      { ...base, reviewCreatedAt: new Date('2026-11-02T22:15:00Z') },
    ]);

    expect(result.weekdayHour[0][23]).toBe(1);
    expect(result.weekdayHour.flat().reduce((a, b) => a + b, 0)).toBe(1);
  });
});
