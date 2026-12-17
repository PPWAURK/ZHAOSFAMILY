import { categoryForPage, type CardCategory } from './card-categories';

export type Bilingual = { zh: string; fr: string };

export type RawCard = {
  sourcePage: number;
  sourceIndex: number;
  name: Bilingual;
  utilisation: Bilingual;
  utensils: Bilingual;
  allergens: Bilingual;
  storageInService: Bilingual;
  storageAfterService: Bilingual;
  shelfLife: Bilingual;
  ingredients: Array<{
    name: Bilingual;
    quantity: string;
    sortOrder: number;
    variant?: string;
  }>;
  steps: Array<{ instruction: Bilingual; sortOrder: number; variant?: string }>;
  note: Bilingual;
  uncertain: string[];
  alternateVersion?: {
    nameZh?: string;
    nameFr?: string;
    steps?: Array<{ instruction: Bilingual }>;
  };
};

export type PlannedRecipe = {
  sourceKey: string;
  category: CardCategory;
  name: Bilingual;
  note: Bilingual;
  cardDetails: Record<string, unknown>;
  ingredients: Array<{
    name: string;
    nameFr: string;
    quantity: number;
    unit: string;
    rawQuantity: string | null;
    sortOrder: number;
  }>;
  steps: Array<{
    instruction: string;
    instructionFr: string;
    sortOrder: number;
  }>;
  warnings: string[];
};

const UNIT_MAX = 30;
const SIMPLE_UNIT = /^[A-Za-zµ个克毫升片只]{0,4}$/;

export function parseQuantity(raw: string): {
  quantity: number;
  unit: string;
  rawQuantity: string | null;
} {
  const text = raw.trim();
  const fraction = /^(\d+)\/(\d+)\s*(.*)$/.exec(text);
  const decimal = /^(\d+(?:[.,]\d+)?)\s*(.*)$/.exec(text);
  let quantity: number;
  let rest: string;
  if (fraction && Number(fraction[2]) > 0) {
    quantity = Number(fraction[1]) / Number(fraction[2]);
    rest = fraction[3];
  } else if (decimal) {
    quantity = Number(decimal[1].replace(',', '.'));
    rest = decimal[2];
  } else {
    return {
      quantity: 0,
      unit: text.slice(0, UNIT_MAX),
      rawQuantity: text || null,
    };
  }
  const unit = rest.trim();
  const isSimple = !fraction && SIMPLE_UNIT.test(unit);
  return {
    quantity: Math.round(quantity * 100) / 100,
    unit: unit.slice(0, UNIT_MAX),
    rawQuantity: isSimple ? null : text,
  };
}

const LEADING_NUMBER = /^\s*\d+\s*[.、)）]\s*/;

function cleanStep(text: string): string {
  return text.replace(LEADING_NUMBER, '').trim();
}

function withVariant(text: string, variant?: string): string {
  if (!variant || text.startsWith(`[${variant}]`)) return text;
  return `[${variant}] ${text}`;
}

function planSteps(card: RawCard, warnings: string[]): PlannedRecipe['steps'] {
  const entries = [...card.steps].sort((a, b) => a.sortOrder - b.sortOrder);
  const zh = entries
    .filter((s) => s.instruction.zh.trim())
    .map((s) => withVariant(cleanStep(s.instruction.zh), s.variant));
  const fr = entries
    .filter((s) => s.instruction.fr.trim())
    .map((s) => withVariant(cleanStep(s.instruction.fr), s.variant));
  const alt = card.alternateVersion;
  for (const step of alt?.steps ?? []) {
    const { zh: altZh, fr: altFr } = step.instruction;
    if (altZh.trim()) zh.push(withVariant(cleanStep(altZh), alt?.nameZh));
    if (altFr.trim()) fr.push(withVariant(cleanStep(altFr), alt?.nameFr));
  }
  if (zh.length !== fr.length) {
    warnings.push(`steps: ${zh.length} zh vs ${fr.length} fr`);
  }
  return Array.from({ length: Math.max(zh.length, fr.length) }, (_, i) => ({
    instruction: zh[i] ?? '',
    instructionFr: fr[i] ?? '',
    sortOrder: i + 1,
  })).filter((s) => s.instruction !== '' || s.instructionFr !== '');
}

export function normalizeCard(card: RawCard): PlannedRecipe {
  if (!card.name.zh.trim()) {
    throw new Error(`Card p${card.sourcePage}-${card.sourceIndex}: empty name`);
  }
  const warnings = card.uncertain.map((field) => `uncertain: ${field}`);
  const ingredients = [...card.ingredients]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((item, index) => {
      const parsed = parseQuantity(item.quantity);
      return {
        name: withVariant(item.name.zh.trim(), item.variant),
        nameFr: withVariant(item.name.fr.trim(), item.variant),
        quantity: parsed.quantity,
        unit: parsed.unit,
        rawQuantity: parsed.rawQuantity,
        sortOrder: index + 1,
      };
    });
  if (ingredients.length === 0) warnings.push('no ingredients');
  const steps = planSteps(card, warnings);
  return {
    sourceKey: `mep-2026-10-p${card.sourcePage}-${card.sourceIndex}`,
    category: categoryForPage(card.sourcePage),
    name: card.name,
    note: card.note,
    cardDetails: {
      utilisation: card.utilisation,
      utensils: card.utensils,
      allergens: card.allergens,
      storageInService: card.storageInService,
      storageAfterService: card.storageAfterService,
      shelfLife: card.shelfLife,
      sourcePage: card.sourcePage,
    },
    ingredients,
    steps,
    warnings,
  };
}
