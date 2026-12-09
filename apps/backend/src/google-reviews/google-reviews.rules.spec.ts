import {
  caseScore,
  classificationFromCorrection,
  normalizeCategories,
  parisDayRange,
  totalScore,
} from './google-reviews.rules';

describe('google reviews rules', () => {
  it('scores cases like the Lark formula, empty counting as zero', () => {
    expect(caseScore(null)).toBe(-1);
    expect(caseScore(1)).toBe(-0.5);
    expect(caseScore(2)).toBe(1);
    expect(caseScore(10)).toBe(3);
  });

  it('adds the case score to the google score', () => {
    expect(totalScore(-3, 4)).toBe(-1);
    expect(totalScore(null, null)).toBe(-1);
  });

  it('keeps known, unique categories, at most three', () => {
    expect(
      normalizeCategories([
        'SERVICE',
        'NOPE',
        'SERVICE',
        'HYGIENE',
        'QUALITE',
        'AMBIANCE',
      ]),
    ).toEqual(['SERVICE', 'HYGIENE', 'QUALITE']);
    expect(normalizeCategories(null)).toEqual([]);
  });

  it('turns a correction into the classification and its 1/0 columns', () => {
    expect(classificationFromCorrection(['QUALITE'])).toEqual({
      classification: ['QUALITE'],
      catService: 0,
      catAmbiance: 0,
      catQualite: 1,
      catHygiene: 0,
      catSecuriteAlimentaire: 0,
      catIndisponible: 0,
    });
  });

  it('maps Paris calendar days to UTC instants across DST', () => {
    expect(parisDayRange('2026-01-15', '2026-07-01')).toEqual({
      gte: new Date('2026-01-14T23:00:00.000Z'),
      lt: new Date('2026-07-01T22:00:00.000Z'),
    });
    expect(parisDayRange()).toBeUndefined();
  });
});
