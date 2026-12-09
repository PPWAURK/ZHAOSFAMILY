import { buildReviewWhere } from './google-reviews.filters';

describe('buildReviewWhere', () => {
  const stores = ['ZHAO-001', 'ZHAO-002'];

  it('limits to the stores and skips the rating cap unless one is given', () => {
    const where = buildReviewWhere({}, stores);

    expect(where.storeId).toEqual({ in: stores });
    expect(where).not.toHaveProperty('rating');
  });

  it('applies the default rating cap but lets the query override it', () => {
    expect(buildReviewWhere({}, stores, 3).rating).toEqual({ lte: 3 });
    expect(buildReviewWhere({ maxRating: 5 }, stores, 3).rating).toEqual({
      lte: 5,
    });
  });

  it('maps NONE to an unset status and other values to an exact match', () => {
    expect(buildReviewWhere({ status: 'NONE' }, stores).status).toBeNull();
    expect(buildReviewWhere({ status: 'Traité' }, stores).status).toBe(
      'Traité',
    );
  });

  it('filters by category and review text', () => {
    const where = buildReviewWhere(
      { category: 'Service', search: 'froid' },
      stores,
    );

    expect(where.classification).toEqual({
      path: '$',
      array_contains: 'Service',
    });
    expect(where.reviewText).toEqual({ contains: 'froid' });
  });
});
