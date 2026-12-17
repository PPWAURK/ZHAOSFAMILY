import {
  cardPdfObjectKey,
  pageFromSourceKey,
  planCardPdfLinks,
} from './card-pdf-plan';

describe('card PDF object keys', () => {
  it('zero-pads the page number in the stored object key', () => {
    // Arrange & Act
    const key = cardPdfObjectKey(2);

    // Assert
    expect(key).toBe('recipe-cards/mep-2026-10/page-02.pdf');
  });
});

describe('pageFromSourceKey', () => {
  it('reads the printed page from an imported source key', () => {
    expect(pageFromSourceKey('mep-2026-10-p69-1')).toBe(69);
  });

  it('returns null for keys from other batches or missing keys', () => {
    expect(pageFromSourceKey('other-batch-p3-1')).toBeNull();
    expect(pageFromSourceKey(null)).toBeNull();
  });
});

describe('planCardPdfLinks', () => {
  it('links each imported recipe to its own page', () => {
    // Arrange
    const recipes = [
      { id: 3, name: '预调芝麻酱汁', sourceKey: 'mep-2026-10-p2-1' },
      { id: 4, name: '25L香料油', sourceKey: 'mep-2026-10-p3-1' },
    ];

    // Act
    const links = planCardPdfLinks(recipes);

    // Assert
    expect(links).toEqual([
      { recipeId: 3, page: 2 },
      { recipeId: 4, page: 3 },
    ]);
  });

  it('links the hand-made recipe for the skipped page by name', () => {
    // Arrange
    const recipes = [{ id: 1, name: '浓缩柚子糖浆', sourceKey: null }];

    // Act
    const links = planCardPdfLinks(recipes);

    // Assert
    expect(links).toEqual([{ recipeId: 1, page: 22 }]);
  });

  it('does not link a same-named recipe that already carries a source key', () => {
    // Arrange
    const recipes = [
      { id: 1, name: '浓缩柚子糖浆', sourceKey: 'mep-2026-10-p22-0' },
    ];

    // Act
    const links = planCardPdfLinks(recipes);

    // Assert
    expect(links).toEqual([{ recipeId: 1, page: 22 }]);
  });
});
