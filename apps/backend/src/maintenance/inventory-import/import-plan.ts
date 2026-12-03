import { monthlyCellKey } from '../../inventory/inventory-bureau.constants';
import {
  IMPORT_YEAR,
  MONTH_SHEETS,
  OPENING_DATE,
  PRODUCTS,
  PURCHASE_FACTORS,
  STORE_CODES,
  type ProductConfig,
  type ProductKey,
} from './import-config';
import {
  normalizeHeader,
  readMonthCells,
  readPurchases,
  type Workbook,
} from './workbook';

export type PlannedMovement = {
  dedupeKey: string;
  productKey: ProductKey;
  productId: string;
  delta: number;
  source: 'opening' | 'purchase' | 'monthly' | 'adjustment';
  sourceId: string | null;
  occurredAt: string;
  restaurantId: number | null;
  totalPriceHt: number | null;
  reason: string;
};

export type ConflictCell = {
  productKey: ProductKey;
  month: string;
  restaurantId: number;
  workbook: number;
  platform: number;
  manual: number;
};

export type PlanContext = {
  productIdByKey: Map<ProductKey, string>;
  restaurantIdByStoreCode: Map<number, number>;
  /** Existing platform / manual outbound quantities by monthlyCellKey. */
  platformByCell: Map<string, number>;
  manualByCell: Map<string, number>;
  importDate: string;
};

export type ImportPlan = {
  movements: PlannedMovement[];
  conflicts: ConflictCell[];
  issues: string[];
};

const KEY_PREFIX = `import${IMPORT_YEAR}`;

/** Converts a workbook quantity to whole pieces, or reports why it cannot. */
function toPieces(
  value: number,
  factor: number,
  where: string,
  issues: string[],
): number {
  const pieces = value * factor;
  const rounded = Math.round(pieces);
  if (Math.abs(pieces - rounded) > 1e-6) {
    issues.push(
      `${where}: ${value} × ${factor} = ${pieces} is not a whole number; rounded to ${rounded}`,
    );
  }
  return rounded;
}

function noon(day: string): string {
  return `${day}T12:00:00.000Z`;
}

function productId(context: PlanContext, key: ProductKey): string {
  const id = context.productIdByKey.get(key);
  if (!id) throw new Error(`No product resolved for ${key}`);
  return id;
}

function stockRows(
  product: ProductConfig,
  context: PlanContext,
  issues: string[],
): PlannedMovement[] {
  const id = productId(context, product.key);
  const factor = product.stockFactor ?? 1;
  const base = {
    productKey: product.key,
    productId: id,
    sourceId: null,
    restaurantId: null,
    totalPriceHt: null,
  };
  const rows: PlannedMovement[] = [
    {
      ...base,
      dedupeKey: `${KEY_PREFIX}:opening:${id}`,
      delta: toPieces(
        product.opening,
        factor,
        `${product.key} opening`,
        issues,
      ),
      source: 'opening',
      occurredAt: noon(OPENING_DATE),
      reason: `Excel Base opening ${IMPORT_YEAR}`,
    },
  ];
  if (product.baseConstant) {
    rows.push({
      ...base,
      dedupeKey: `${KEY_PREFIX}:base-constant:${id}`,
      delta: product.baseConstant,
      source: 'adjustment',
      occurredAt: noon(OPENING_DATE),
      reason: 'Excel Base total constant',
    });
  }
  if (product.remainingConstant) {
    rows.push({
      ...base,
      dedupeKey: `${KEY_PREFIX}:remaining-constant:${id}`,
      delta: product.remainingConstant,
      source: 'adjustment',
      occurredAt: noon(context.importDate),
      reason: 'Excel Base remaining constant',
    });
  }
  return rows.filter((row) => row.delta !== 0);
}

function purchaseRows(
  workbook: Workbook,
  context: PlanContext,
  issues: string[],
): PlannedMovement[] {
  const byHeader = new Map(
    PRODUCTS.filter((p) => p.achatHeader).map((p) => [
      normalizeHeader(p.achatHeader),
      p,
    ]),
  );
  return readPurchases(workbook.sheets.achat).flatMap((purchase) => {
    const product = byHeader.get(purchase.header);
    if (!product) {
      issues.push(`achat: unknown product header "${purchase.header}"`);
      return [];
    }
    if (purchase.dateGuessed) {
      issues.push(
        `achat ${product.key} ×${purchase.quantity}: no date in the sheet, used ${purchase.date}`,
      );
    }
    const id = productId(context, product.key);
    const factor = PURCHASE_FACTORS[product.key] ?? product.stockFactor ?? 1;
    return [
      {
        dedupeKey: `${KEY_PREFIX}:purchase:${id}:${purchase.block}`,
        productKey: product.key,
        productId: id,
        delta: toPieces(
          purchase.quantity,
          factor,
          `${product.key} purchase ${purchase.date}`,
          issues,
        ),
        source: 'purchase' as const,
        sourceId: null,
        occurredAt: noon(purchase.date),
        restaurantId: null,
        totalPriceHt: purchase.totalPriceHt,
        reason: 'Excel achat',
      },
    ];
  });
}

function monthRows(
  workbook: Workbook,
  context: PlanContext,
  issues: string[],
  conflicts: ConflictCell[],
): PlannedMovement[] {
  const byRow = new Map(PRODUCTS.map((p) => [p.monthRow, p]));
  const rows: PlannedMovement[] = [];
  const seen = new Set<string>();
  MONTH_SHEETS.forEach((sheetName, index) => {
    const month = `${IMPORT_YEAR}-${String(index + 1).padStart(2, '0')}`;
    for (const cell of readMonthCells(workbook.sheets[sheetName])) {
      const product = byRow.get(cell.row);
      const storeCode = STORE_CODES[cell.storeHeader];
      const restaurantId =
        storeCode === undefined
          ? undefined
          : context.restaurantIdByStoreCode.get(storeCode);
      if (!product || restaurantId === undefined) {
        issues.push(
          `${sheetName} row ${cell.row} "${cell.storeHeader}": no product or store mapping`,
        );
        continue;
      }
      const id = productId(context, product.key);
      const factor = product.monthFactors?.[sheetName] ?? 1;
      const workbookPieces = toPieces(
        cell.value,
        factor,
        `${sheetName} ${product.key} ${cell.storeHeader}`,
        issues,
      );
      const key = monthlyCellKey(id, month, restaurantId);
      seen.add(key);
      const platform = context.platformByCell.get(key) ?? 0;
      const manual = context.manualByCell.get(key) ?? 0;
      if (platform + manual > workbookPieces) {
        conflicts.push({
          productKey: product.key,
          month,
          restaurantId,
          workbook: workbookPieces,
          platform,
          manual,
        });
      }
      // The workbook wins: a negative extra cancels surplus platform orders.
      const extra = workbookPieces - platform - manual;
      if (extra !== 0) {
        rows.push(monthlyRow(product.key, id, month, restaurantId, extra));
      }
    }
  });
  const lastMonth = lastWorkbookMonth(workbook);
  const unmatched = unmatchedPlatformCells(context, seen).filter(
    (c) => c.month <= lastMonth,
  );
  conflicts.push(...unmatched);
  for (const c of unmatched) {
    const id = productId(context, c.productKey);
    rows.push(
      monthlyRow(
        c.productKey,
        id,
        c.month,
        c.restaurantId,
        -(c.platform + c.manual),
      ),
    );
  }
  return rows;
}

function monthlyRow(
  productKey: ProductKey,
  id: string,
  month: string,
  restaurantId: number,
  extra: number,
): PlannedMovement {
  return {
    dedupeKey: monthlyCellKey(id, month, restaurantId),
    productKey,
    productId: id,
    delta: -extra,
    source: 'monthly',
    sourceId: `${month}:${restaurantId}`,
    occurredAt: noon(`${month}-01`),
    restaurantId,
    totalPriceHt: null,
    reason: 'Excel monthly sheet',
  };
}

/** Last month that has any store cell; later months are left untouched. */
function lastWorkbookMonth(workbook: Workbook): string {
  let last = `${IMPORT_YEAR}-00`;
  MONTH_SHEETS.forEach((sheetName, index) => {
    if (readMonthCells(workbook.sheets[sheetName]).length > 0) {
      last = `${IMPORT_YEAR}-${String(index + 1).padStart(2, '0')}`;
    }
  });
  return last;
}

/** Platform or manual quantities in cells the workbook leaves empty. */
function unmatchedPlatformCells(
  context: PlanContext,
  seen: Set<string>,
): ConflictCell[] {
  const keyById = new Map(
    [...context.productIdByKey].map(([key, id]) => [id, key]),
  );
  const keys = new Set([
    ...context.platformByCell.keys(),
    ...context.manualByCell.keys(),
  ]);
  return [...keys]
    .filter((key) => !seen.has(key))
    .flatMap((key) => {
      const [, productId, month, restaurant] = key.split(':');
      const productKey = keyById.get(productId);
      if (!productKey || !month.startsWith(`${IMPORT_YEAR}-`)) return [];
      return [
        {
          productKey,
          month,
          restaurantId: Number(restaurant),
          workbook: 0,
          platform: context.platformByCell.get(key) ?? 0,
          manual: context.manualByCell.get(key) ?? 0,
        },
      ];
    })
    .sort((a, b) => a.month.localeCompare(b.month));
}

export function buildImportPlan(
  workbook: Workbook,
  context: PlanContext,
): ImportPlan {
  const issues: string[] = [];
  const conflicts: ConflictCell[] = [];
  const movements = [
    ...PRODUCTS.flatMap((p) => stockRows(p, context, issues)),
    ...purchaseRows(workbook, context, issues),
    ...monthRows(workbook, context, issues, conflicts),
  ];
  return { movements, conflicts, issues };
}
