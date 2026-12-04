/**
 * Imports the 2026 marketing expenses (rows 22+ of the monthly sheets).
 *
 *   node dist/maintenance/import-marketing-2026.js <workbook.json> [--apply]
 *
 * Dry run by default: prints the report and writes nothing. --apply writes in
 * one transaction and only creates what is missing, so re-running never
 * overwrites values edited on the page.
 */
import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import { IMPORT_YEAR, MONTH_SHEETS } from './inventory-import/import-config';
import { restaurantsByStoreCode } from './inventory-import/import-db';
import type { Sheet } from './inventory-import/workbook';
import {
  planMarketingMonth,
  type MarketingPlan,
  type SharedPrices,
} from './marketing-import/marketing-plan';

/** June: the English and Chinese A4 menus share the French menu's price. */
const SHARED_PRICES: Partial<Record<string, SharedPrices>> = {
  june: { 26: 25, 27: 25 },
};
const TOLERANCE_EUR = 0.01;

type MarketingWorkbook = { marketing?: Record<string, Sheet> };
type Tx = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];

function buildPlans(
  workbook: MarketingWorkbook,
  stores: ReadonlyMap<number, number>,
): MarketingPlan[] {
  const sheets = workbook.marketing;
  if (!sheets) throw new Error('No "marketing" data: re-run the extractor.');
  return MONTH_SHEETS.map((name, index) =>
    planMarketingMonth(
      `${IMPORT_YEAR}-${String(index + 1).padStart(2, '0')}`,
      sheets[name] ?? {},
      stores,
      SHARED_PRICES[name],
    ),
  ).filter((plan) => plan.adFees.length > 0 || plan.items.length > 0);
}

function computedStoreTotal(plan: MarketingPlan, restaurantId: number): number {
  const fee = plan.adFees.find((f) => f.restaurantId === restaurantId);
  return plan.items.reduce((sum, item) => {
    const mine = item.quantities.find((q) => q.restaurantId === restaurantId);
    if (!mine || item.price === null) return sum;
    const all = item.quantities.reduce((s, q) => s + q.quantity, 0);
    const unit = item.priceMode === 'unit' ? item.price : item.price / all;
    return sum + mine.quantity * unit;
  }, fee?.amount ?? 0);
}

function printPlan(plan: MarketingPlan): void {
  const fees = plan.adFees.reduce((sum, f) => sum + f.amount, 0);
  console.log(
    `\n== ${plan.month}: ad fees ${fees.toFixed(2)} € (${plan.adFees.length} stores)`,
  );
  for (const item of plan.items) {
    const quantity = item.quantities.reduce((s, q) => s + q.quantity, 0);
    const price =
      item.price === null ? 'NO PRICE' : `${item.priceMode} ${item.price}`;
    console.log(`  ${item.name} | ${price} | quantity ${quantity}`);
  }
  for (const expected of plan.sheetTotals) {
    const computed = computedStoreTotal(plan, expected.restaurantId);
    if (Math.abs(computed - expected.amount) <= TOLERANCE_EUR) continue;
    console.log(
      `  ! store ${expected.restaurantId}: computed ${computed.toFixed(2)}, sheet ${expected.amount.toFixed(2)}`,
    );
  }
}

async function applyPlan(tx: Tx, plan: MarketingPlan): Promise<number> {
  const fees = await tx.marketingAdFee.createMany({
    data: plan.adFees.map((f) => ({ month: plan.month, ...f })),
    skipDuplicates: true,
  });
  let created = fees.count;
  for (const { name, priceMode, price, quantities } of plan.items) {
    const where = { month_name: { month: plan.month, name } };
    if (await tx.marketingItem.findUnique({ where })) continue;
    await tx.marketingItem.create({
      data: {
        month: plan.month,
        name,
        priceMode,
        price,
        quantities: { create: quantities },
      },
    });
    created += 1;
  }
  return created;
}

async function main(): Promise<void> {
  const path = process.argv[2];
  if (!path || path.startsWith('--')) {
    throw new Error('Usage: import-marketing-2026 <workbook.json> [--apply]');
  }
  const isApply = process.argv.includes('--apply');
  const db = new PrismaClient();
  try {
    console.log(`Database: ${new URL(process.env.DATABASE_URL ?? '').host}`);
    const workbook = JSON.parse(
      readFileSync(path, 'utf8'),
    ) as MarketingWorkbook;
    const plans = buildPlans(workbook, await restaurantsByStoreCode(db));
    plans.forEach(printPlan);
    if (!isApply) {
      console.log('\nDry run: nothing written. Add --apply to write.');
      return;
    }
    const created = await db.$transaction(
      async (tx) => {
        let total = 0;
        for (const plan of plans) total += await applyPlan(tx, plan);
        return total;
      },
      { timeout: 120_000 },
    );
    console.log(`\nApplied: ${created} fees and items created.`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
