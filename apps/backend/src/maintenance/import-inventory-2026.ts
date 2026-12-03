/**
 * Imports the 2026 office inventory workbook into the stock ledger.
 *
 *   node dist/maintenance/import-inventory-2026.js <workbook.json>
 *        [--counts <counts.json>] [--delete-manual --backup <file.json>] [--apply]
 *
 * Dry run by default: prints the report and writes nothing. --apply writes
 * everything in one transaction; re-running is idempotent (dedupe keys).
 * --delete-manual removes the year's manual Bureau movements after saving
 * them to --backup. counts.json maps product keys to physically counted
 * pieces; each difference is booked as a final stocktake adjustment.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import { PRODUCTS, type ProductKey } from './inventory-import/import-config';
import {
  createMissingProducts,
  isInYear,
  isManualOutbound,
  isOrderMovement,
  loadMovements,
  planOrderBackfill,
  resolveProducts,
  restaurantsByStoreCode,
  sumByCell,
  type BackfillMovement,
  type ExistingMovement,
} from './inventory-import/import-db';
import {
  buildImportPlan,
  type ImportPlan,
  type PlannedMovement,
} from './inventory-import/import-plan';
import {
  printReport,
  type StocktakeLine,
} from './inventory-import/import-report';
import type { Workbook } from './inventory-import/workbook';

type Options = {
  workbookPath: string;
  apply: boolean;
  deleteManual: boolean;
  backupPath: string | null;
  countsPath: string | null;
};

function argAfter(flag: string): string | null {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? (process.argv[index + 1] ?? null) : null;
}

function parseOptions(): Options {
  const workbookPath = process.argv[2];
  if (!workbookPath || workbookPath.startsWith('--')) {
    throw new Error('Usage: import-inventory-2026 <workbook.json> [--apply]');
  }
  const options = {
    workbookPath,
    apply: process.argv.includes('--apply'),
    deleteManual: process.argv.includes('--delete-manual'),
    backupPath: argAfter('--backup'),
    countsPath: argAfter('--counts'),
  };
  if (options.deleteManual && !options.backupPath) {
    throw new Error('--delete-manual requires --backup <file.json>');
  }
  return options;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

type Snapshot = {
  productIds: Map<ProductKey, string>;
  existing: ExistingMovement[];
  backfill: BackfillMovement[];
  manualToDelete: ExistingMovement[];
  plan: ImportPlan;
};

async function snapshot(
  db: PrismaClient,
  workbook: Workbook,
  options: Options,
  productIds: Map<ProductKey, string>,
): Promise<Snapshot> {
  const ids = [...productIds.values()];
  const existing = await loadMovements(db, ids);
  const bureauIds = new Set(ids);
  const backfill = (await planOrderBackfill(db)).filter((b) => b.dedupeKey);
  const manualToDelete = options.deleteManual
    ? existing.filter((m) => m.source === 'manual' && isInYear(m.occurredAt))
    : [];
  const deleted = new Set(manualToDelete.map((m) => m.id));
  const kept = existing.filter((m) => !deleted.has(m.id));
  const platformByCell = sumByCell([
    ...kept.filter((m) => isOrderMovement(m.source)),
    ...backfill.filter((b) => bureauIds.has(b.productId)),
  ]);
  const manualByCell = sumByCell(kept.filter(isManualOutbound));
  const plan = buildImportPlan(workbook, {
    productIdByKey: productIds,
    restaurantIdByStoreCode: await restaurantsByStoreCode(db),
    platformByCell,
    manualByCell,
    importDate: today(),
  });
  return { productIds, existing, backfill, manualToDelete, plan };
}

/** Stock per product after the import, and the stocktake rows from counts. */
function stocktake(
  snap: Snapshot,
  counts: Partial<Record<ProductKey, number>>,
): StocktakeLine[] {
  const replaced = new Set(snap.plan.movements.map((m) => m.dedupeKey));
  const deleted = new Set(snap.manualToDelete.map((m) => m.id));
  return PRODUCTS.map((config) => {
    const id = snap.productIds.get(config.key) as string;
    const sum = (rows: { productId: string; delta: number }[]): number =>
      rows.filter((r) => r.productId === id).reduce((s, r) => s + r.delta, 0);
    const computed =
      sum(
        snap.existing.filter(
          (m) =>
            !deleted.has(m.id) && !(m.dedupeKey && replaced.has(m.dedupeKey)),
        ),
      ) +
      sum(snap.backfill) +
      sum(snap.plan.movements);
    const counted = counts[config.key] ?? null;
    return { key: config.key, productId: id, computed, counted };
  });
}

async function apply(
  db: PrismaClient,
  workbook: Workbook,
  options: Options,
  counts: Partial<Record<ProductKey, number>>,
): Promise<void> {
  await db.$transaction(
    async (tx) => {
      const productIds = await createMissingProducts(
        tx,
        await resolveProducts(tx),
      );
      const snap = await snapshot(
        tx as unknown as PrismaClient,
        workbook,
        options,
        productIds,
      );
      if (snap.manualToDelete.length > 0) {
        await tx.inventoryMovement.deleteMany({
          where: { id: { in: snap.manualToDelete.map((m) => m.id) } },
        });
      }
      await tx.inventoryMovement.createMany({
        data: snap.backfill.map((b) => ({
          productId: BigInt(b.productId),
          delta: b.delta,
          source: 'order',
          sourceId: b.sourceId,
          restaurantId: b.restaurantId,
          occurredAt: b.occurredAt,
          userId: b.userId,
          reason: 'Purchase order created (backfill)',
          dedupeKey: b.dedupeKey,
        })),
        skipDuplicates: true,
      });
      for (const m of snap.plan.movements) await upsertPlanned(tx, m);
      for (const line of stocktake(snap, counts)) {
        if (line.counted === null || line.counted === line.computed) continue;
        await upsertPlanned(tx, {
          dedupeKey: `import2026:stocktake:${line.productId}`,
          productKey: line.key,
          productId: line.productId,
          delta: line.counted - line.computed,
          source: 'adjustment',
          sourceId: null,
          occurredAt: `${today()}T12:00:00.000Z`,
          restaurantId: null,
          totalPriceHt: null,
          reason: 'Stocktake (import)',
        });
      }
    },
    { timeout: 120_000 },
  );
}

async function upsertPlanned(
  tx: Parameters<Parameters<PrismaClient['$transaction']>[0]>[0],
  m: PlannedMovement,
): Promise<void> {
  const data = {
    delta: m.delta,
    source: m.source,
    sourceId: m.sourceId,
    occurredAt: new Date(m.occurredAt),
    restaurantId: m.restaurantId,
    totalPriceHt: m.totalPriceHt,
    reason: m.reason,
  };
  await tx.inventoryMovement.upsert({
    where: { dedupeKey: m.dedupeKey },
    update: data,
    create: { ...data, productId: BigInt(m.productId), dedupeKey: m.dedupeKey },
  });
}

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL must be set');
  const options = parseOptions();
  const host = new URL(process.env.DATABASE_URL).host;
  process.stdout.write(
    `Target database: ${host}\nMode: ${options.apply ? 'APPLY' : 'dry run'}\n\n`,
  );
  const workbook = JSON.parse(
    readFileSync(options.workbookPath, 'utf8'),
  ) as Workbook;
  const counts = options.countsPath
    ? (JSON.parse(readFileSync(options.countsPath, 'utf8')) as Partial<
        Record<ProductKey, number>
      >)
    : {};
  const db = new PrismaClient();
  try {
    const snap = await snapshot(
      db,
      workbook,
      options,
      await resolveProducts(db),
    );
    printReport(workbook, snap, stocktake(snap, counts));
    if (!options.apply) return;
    if (snap.manualToDelete.length > 0 && options.backupPath) {
      writeFileSync(
        options.backupPath,
        JSON.stringify(
          snap.manualToDelete,
          (_k, v: unknown) => (typeof v === 'bigint' ? v.toString() : v),
          1,
        ),
      );
      process.stdout.write(
        `Backup of deleted manual movements: ${options.backupPath}\n`,
      );
    }
    await apply(db, workbook, options, counts);
    process.stdout.write('Import applied.\n');
  } finally {
    await db.$disconnect();
  }
}

void main().catch((error: unknown) => {
  process.stderr.write(
    `Inventory import failed: ${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exitCode = 1;
});
