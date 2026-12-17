export type CardCategory = {
  code: string;
  nameZh: string;
  nameFr: string;
};

type PageRange = CardCategory & { from: number; to: number };

/** Page ranges of "Mise en place 酱汁及半成品标准 (Oct 2026)". */
const PAGE_RANGES: readonly PageRange[] = [
  {
    from: 1,
    to: 8,
    code: 'sauce_base',
    nameZh: '基础酱汁',
    nameFr: 'Sauces de base',
  },
  {
    from: 9,
    to: 9,
    code: 'sauce_bun',
    nameZh: '馍类酱汁',
    nameFr: 'Sauces pour mo',
  },
  {
    from: 10,
    to: 16,
    code: 'sauce_cold_hot_starter',
    nameZh: '冷热前菜类酱汁',
    nameFr: 'Sauces entrées froides et chaudes',
  },
  {
    from: 17,
    to: 18,
    code: 'sauce_liangpi',
    nameZh: '凉皮类酱汁',
    nameFr: 'Sauces liangpi',
  },
  {
    from: 19,
    to: 23,
    code: 'sauce_dessert_drink',
    nameZh: '甜品与饮品酱汁',
    nameFr: 'Sauces desserts et boissons',
  },
  {
    from: 24,
    to: 26,
    code: 'sauce_rice',
    nameZh: '饭类产品酱汁',
    nameFr: 'Sauces riz',
  },
  {
    from: 27,
    to: 35,
    code: 'semi_base',
    nameZh: '基础半成品',
    nameFr: 'Semi-finis de base',
  },
  {
    from: 36,
    to: 40,
    code: 'semi_cold_starter',
    nameZh: '冷前菜半成品',
    nameFr: 'Semi-finis entrées froides',
  },
  {
    from: 41,
    to: 43,
    code: 'semi_hot_starter',
    nameZh: '热前菜半成品',
    nameFr: 'Semi-finis entrées chaudes',
  },
  {
    from: 44,
    to: 48,
    code: 'semi_bun',
    nameZh: '馍半成品',
    nameFr: 'Semi-finis mo',
  },
  {
    from: 49,
    to: 49,
    code: 'semi_noodle',
    nameZh: '面条半成品',
    nameFr: 'Semi-finis nouilles',
  },
  {
    from: 50,
    to: 53,
    code: 'semi_liangpi',
    nameZh: '凉皮/凉面半成品',
    nameFr: 'Semi-finis liangpi / liangmian',
  },
  {
    from: 54,
    to: 61,
    code: 'semi_claypot',
    nameZh: '砂锅半成品',
    nameFr: 'Semi-finis cocotte',
  },
  {
    from: 62,
    to: 68,
    code: 'semi_rice',
    nameZh: '米饭半成品',
    nameFr: 'Semi-finis riz',
  },
  {
    from: 69,
    to: 71,
    code: 'semi_dessert',
    nameZh: '甜品半成品',
    nameFr: 'Semi-finis desserts',
  },
  {
    from: 72,
    to: 72,
    code: 'semi_drink',
    nameZh: '饮料半成品',
    nameFr: 'Semi-finis boissons',
  },
];

export function categoryForPage(page: number): CardCategory {
  const range = PAGE_RANGES.find((r) => page >= r.from && page <= r.to);
  if (!range) {
    throw new Error(`No category for page ${page}`);
  }
  return { code: range.code, nameZh: range.nameZh, nameFr: range.nameFr };
}
