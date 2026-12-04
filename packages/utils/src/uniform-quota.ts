/** Yearly uniform quota of a store, as returned by `GET /uniform-quota/store`. */
export type UniformQuotaItem = {
  itemId: number;
  nameZh: string;
  nameFr: string;
  productIds: string[];
  /** Pieces sold at the normal price this year; null when not limited. */
  quota: number | null;
  used: number;
  remaining: number | null;
};

export type UniformQuotaStatus = {
  year: number;
  priceFactor: number;
  items: UniformQuotaItem[];
};

export type UniformCartLine = {
  key: string;
  productId: string;
  /** Pieces ordered. */
  quantity: number;
  unitPrice: number | null;
};

export type UniformCartPreview = {
  /** Per cart line: pieces above the quota and what they add to the total. */
  lines: Map<string, { over: number; extra: number }>;
  /** Per uniform kind: pieces in the cart. */
  ordered: Map<number, number>;
  extra: number;
};

export function findUniformItem(
  status: UniformQuotaStatus | null | undefined,
  productId: string,
): UniformQuotaItem | undefined {
  return status?.items.find(
    (item) => item.remaining !== null && item.productIds.includes(productId),
  );
}

function roundCents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * What the cart will cost above the normal price. Mirrors the backend, which
 * stays authoritative: lines of one uniform kind use the remainder in order.
 */
export function previewUniformCart(
  cart: UniformCartLine[],
  status: UniformQuotaStatus | null | undefined,
): UniformCartPreview {
  const lines: UniformCartPreview["lines"] = new Map();
  const ordered: UniformCartPreview["ordered"] = new Map();
  let extra = 0;
  for (const line of cart) {
    const item = findUniformItem(status, line.productId);
    if (!status || !item || line.quantity <= 0) continue;
    const before = ordered.get(item.itemId) ?? 0;
    const left = Math.max((item.remaining ?? 0) - before, 0);
    const over = Math.max(line.quantity - left, 0);
    const lineExtra = roundCents(over * (line.unitPrice ?? 0) * (status.priceFactor - 1));
    ordered.set(item.itemId, before + line.quantity);
    lines.set(line.key, { over, extra: lineExtra });
    extra = roundCents(extra + lineExtra);
  }
  return { lines, ordered, extra };
}

const COPY = {
  zh: {
    remaining: "本店 {year} 年{name}原价额度剩余 {count} 件",
    after: "本单后剩 {count} 件",
    over: "超出 {count} 件按 {factor} 倍价",
    unavailable: "暂时读不到工服剩余额度，价格以提交后的订单为准。",
  },
  en: {
    remaining: "{name}: {count} left at normal price for your store in {year}",
    after: "{count} left after this order",
    over: "{count} over quota at {factor}× price",
    unavailable: "Uniform quota unavailable; the saved order sets the price.",
  },
  fr: {
    remaining: "{name} : {count} au tarif normal pour votre magasin en {year}",
    after: "reste {count} après cette commande",
    over: "{count} hors quota au tarif ×{factor}",
    unavailable: "Quota tenues indisponible ; la commande enregistrée fixe le prix.",
  },
} as const;

export type UniformQuotaLanguage = keyof typeof COPY;

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

export function uniformQuotaUnavailable(lang: UniformQuotaLanguage): string {
  return COPY[lang].unavailable;
}

/** The notes shown under a uniform product while ordering. */
export function describeUniformProduct(
  status: UniformQuotaStatus | null | undefined,
  preview: UniformCartPreview,
  productId: string,
  lineKeys: string[],
  lang: UniformQuotaLanguage,
): { summary: string; warning: string } | null {
  const item = findUniformItem(status, productId);
  if (!status || !item || item.remaining === null) return null;
  const copy = COPY[lang];
  const name = lang === "zh" ? item.nameZh : item.nameFr;
  const ordered = preview.ordered.get(item.itemId) ?? 0;
  const over = lineKeys.reduce((sum, key) => sum + (preview.lines.get(key)?.over ?? 0), 0);
  const base = fill(copy.remaining, {
    name,
    year: status.year,
    count: item.remaining,
  });
  const after = fill(copy.after, {
    count: Math.max(item.remaining - ordered, 0),
  });
  return {
    summary: ordered > 0 ? `${base} · ${after}` : base,
    warning: over > 0 ? fill(copy.over, { count: over, factor: status.priceFactor }) : "",
  };
}
