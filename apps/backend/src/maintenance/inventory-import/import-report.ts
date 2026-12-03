import { MONTH_SHEETS, PRODUCTS, type ProductKey } from './import-config';
import {
  isInYear,
  type BackfillMovement,
  type ExistingMovement,
} from './import-db';
import type { ImportPlan } from './import-plan';
import { findTotalMismatches, type Workbook } from './workbook';

export type StocktakeLine = {
  key: ProductKey;
  productId: string;
  computed: number;
  counted: number | null;
};

export type ReportInput = {
  productIds: Map<ProductKey, string>;
  existing: ExistingMovement[];
  backfill: BackfillMovement[];
  manualToDelete: ExistingMovement[];
  plan: ImportPlan;
};

function write(line = ''): void {
  process.stdout.write(`${line}\n`);
}

function day(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function existingSection(input: ReportInput): void {
  const keyById = new Map([...input.productIds].map(([k, id]) => [id, k]));
  const rows = input.existing.filter(
    (m) =>
      isInYear(m.occurredAt) &&
      m.source !== 'order' &&
      !m.source.startsWith('order-'),
  );
  write(
    `1. Existing non-order movements this year on Bureau products: ${rows.length}`,
  );
  for (const m of rows) {
    write(
      `   #${m.id} ${day(m.occurredAt)} ${keyById.get(m.productId)} ${m.source} ${m.delta > 0 ? '+' : ''}${m.delta} store=${m.restaurantId ?? '-'} ${m.reason ?? ''}`,
    );
  }
  write(
    input.manualToDelete.length > 0
      ? `   → ${input.manualToDelete.length} manual movements will be DELETED (after backup).`
      : '   → kept (pass --delete-manual --backup <file> to remove the manual ones).',
  );
  write();
}

function backfillSection(input: ReportInput): void {
  const orders = new Set(input.backfill.map((b) => b.sourceId));
  const pieces = input.backfill.reduce((s, b) => s - b.delta, 0);
  write(
    `2. Store orders of this year without stock movements (Bureau + Emballage): ${orders.size} orders, ${input.backfill.length} lines, ${pieces} pieces to book.`,
  );
  write();
}

function planSection(input: ReportInput): void {
  const bySource = new Map<string, { n: number; pieces: number }>();
  for (const m of input.plan.movements) {
    const s = bySource.get(m.source) ?? { n: 0, pieces: 0 };
    bySource.set(m.source, { n: s.n + 1, pieces: s.pieces + m.delta });
  }
  write('3-5. Rows to write from the workbook:');
  for (const [source, s] of bySource)
    write(`   ${source}: ${s.n} rows, total delta ${s.pieces}`);
  write(
    `   Cells where platform orders (+ manual) exceed the workbook (${input.plan.conflicts.length}; corrected to the workbook):`,
  );
  for (const c of input.plan.conflicts) {
    write(
      `   ${c.month} ${c.productKey} store=${c.restaurantId}: workbook ${c.workbook}, platform ${c.platform}, manual ${c.manual}`,
    );
  }
  write();
}

function issuesSection(workbook: Workbook, plan: ImportPlan): void {
  write('Workbook checks:');
  for (const issue of plan.issues) write(`   ! ${issue}`);
  for (const sheet of MONTH_SHEETS) {
    for (const m of findTotalMismatches(workbook.sheets[sheet])) {
      write(
        `   ! ${sheet} row ${m.row}: Total column ${String(m.sheetTotal)} ≠ store sum ${m.recomputed}`,
      );
    }
  }
  write();
}

function stockSection(workbook: Workbook, lines: StocktakeLine[]): void {
  write(
    '6. Remaining stock per product (pieces) vs Excel Base G (Excel units):',
  );
  write('   product          computed  excelG  counted  final-adjustment');
  for (const line of lines) {
    const config = PRODUCTS.find((p) => p.key === line.key);
    const excel = workbook.sheets.Base[`G${(config?.monthRow ?? 0) - 1}`]?.v;
    const adjust =
      line.counted === null ? '-' : String(line.counted - line.computed);
    write(
      `   ${line.key.padEnd(16)} ${String(line.computed).padStart(8)}  ${String(excel ?? '-').padStart(6)}  ${String(line.counted ?? '?').padStart(7)}  ${adjust}`,
    );
  }
  write();
  const negative = lines.filter((l) => (l.counted ?? l.computed) < 0);
  write(
    `7. Products ending negative (would block store ordering): ${negative.length === 0 ? 'none' : negative.map((l) => l.key).join(', ')}`,
  );
}

export function printReport(
  workbook: Workbook,
  input: ReportInput,
  lines: StocktakeLine[],
): void {
  existingSection(input);
  backfillSection(input);
  planSection(input);
  issuesSection(workbook, input.plan);
  stockSection(workbook, lines);
}
