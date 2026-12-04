import type { UniformOverview, UniformRulesInput } from "@/features/inventory/types/uniforms";

export type RulesDraft = {
  multiplier: string;
  items: { id: number; perPerson: string; productIds: string[] }[];
};

/** A whole number, `null` for an empty field, `undefined` when unreadable. */
export function parseCount(text: string): number | null | undefined {
  const value = text.trim();
  if (value === "") return null;
  return /^\d+$/.test(value) ? Number(value) : undefined;
}

export function draftFromOverview(data: UniformOverview): RulesDraft {
  return {
    multiplier: String(data.quotaMultiplier),
    items: data.items.map((item) => ({
      id: item.id,
      perPerson: item.perPerson === null ? "" : String(item.perPerson),
      productIds: item.productIds,
    })),
  };
}

/** The request body, or null when a field cannot be read. */
export function rulesFromDraft(draft: RulesDraft): UniformRulesInput | null {
  const quotaMultiplier = parseCount(draft.multiplier);
  if (!quotaMultiplier) return null;
  const items: UniformRulesInput["items"] = [];
  for (const item of draft.items) {
    const perPerson = parseCount(item.perPerson);
    if (perPerson === undefined) return null;
    items.push({ id: item.id, perPerson, productIds: item.productIds });
  }
  return { quotaMultiplier, items };
}
