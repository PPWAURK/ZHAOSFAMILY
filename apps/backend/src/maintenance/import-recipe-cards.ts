/**
 * Imports the printed "Mise en place" recipe cards (one JSON entry per card).
 *
 *   node dist/maintenance/import-recipe-cards.js <cards.json> [--apply]
 *
 * Dry run by default: prints the report and writes nothing. --apply upserts
 * every card by source_key in one transaction; new recipes are created as
 * drafts, existing ones keep their status. Re-running is idempotent.
 */
import { readFileSync } from 'node:fs';
import { PrismaClient, type Prisma } from '@prisma/client';
import {
  normalizeCard,
  type PlannedRecipe,
  type RawCard,
} from './recipe-card-import/card-plan';

function loadPlans(path: string): PlannedRecipe[] {
  const cards = JSON.parse(readFileSync(path, 'utf8')) as RawCard[];
  const plans = cards.map(normalizeCard);
  const keys = new Set(plans.map((p) => p.sourceKey));
  if (keys.size !== plans.length) {
    throw new Error('Duplicate source keys in input');
  }
  return plans;
}

function printReport(plans: PlannedRecipe[]): void {
  const byCategory = new Map<string, number>();
  for (const plan of plans) {
    byCategory.set(
      plan.category.nameZh,
      (byCategory.get(plan.category.nameZh) ?? 0) + 1,
    );
  }
  console.log(`Cards: ${plans.length}`);
  for (const [name, count] of byCategory) console.log(`  ${name}: ${count}`);
  const ingredients = plans.reduce((n, p) => n + p.ingredients.length, 0);
  const steps = plans.reduce((n, p) => n + p.steps.length, 0);
  console.log(`Ingredients: ${ingredients}, steps: ${steps}`);
  const warned = plans.filter((p) => p.warnings.length > 0);
  console.log(`Cards with warnings: ${warned.length}`);
  for (const plan of warned) {
    console.log(
      `  ${plan.sourceKey} ${plan.name.zh}: ${plan.warnings.join('; ')}`,
    );
  }
}

function blankToNull(value: string): string | null {
  return value.trim() === '' ? null : value.trim();
}

function recipeData(plan: PlannedRecipe, categoryId: number) {
  return {
    name: plan.name.zh,
    nameFr: blankToNull(plan.name.fr),
    category: plan.category.nameZh,
    categoryFr: plan.category.nameFr,
    categoryId,
    note: blankToNull(plan.note.zh),
    noteFr: blankToNull(plan.note.fr),
    cardDetails: plan.cardDetails as Prisma.InputJsonValue,
  };
}

async function upsertPlan(
  tx: Prisma.TransactionClient,
  plan: PlannedRecipe,
  categoryId: number,
): Promise<'created' | 'updated' | 'skipped'> {
  const data = recipeData(plan, categoryId);
  const existing = await tx.recipe.findUnique({
    where: { sourceKey: plan.sourceKey },
    select: { id: true },
  });
  if (!existing) {
    const manual = await tx.recipe.findFirst({
      where: { name: plan.name.zh, sourceKey: null },
      select: { id: true },
    });
    if (manual) {
      console.log(
        `Skipped ${plan.sourceKey} ${plan.name.zh}: recipe #${manual.id} already exists`,
      );
      return 'skipped';
    }
  }
  const recipe = existing
    ? await tx.recipe.update({ where: { id: existing.id }, data })
    : await tx.recipe.create({
        data: { ...data, sourceKey: plan.sourceKey, status: 'draft' },
      });
  await tx.recipeIngredient.deleteMany({ where: { recipeId: recipe.id } });
  await tx.recipeStep.deleteMany({ where: { recipeId: recipe.id } });
  await tx.recipeIngredient.createMany({
    data: plan.ingredients.map((item) => ({
      recipeId: recipe.id,
      name: item.name,
      nameFr: blankToNull(item.nameFr),
      quantity: item.quantity,
      unit: item.unit,
      rawQuantity: item.rawQuantity,
      sortOrder: item.sortOrder,
    })),
  });
  await tx.recipeStep.createMany({
    data: plan.steps.map((step) => ({
      recipeId: recipe.id,
      instruction: step.instruction,
      instructionFr: blankToNull(step.instructionFr),
      sortOrder: step.sortOrder,
    })),
  });
  return existing ? 'updated' : 'created';
}

async function applyPlans(
  prisma: PrismaClient,
  plans: PlannedRecipe[],
): Promise<void> {
  const categories = await prisma.recipeCategory.findMany();
  const idByCode = new Map(categories.map((c) => [c.code, c.id]));
  const missing = plans.filter((p) => !idByCode.has(p.category.code));
  if (missing.length > 0) {
    throw new Error(
      `Unknown categories: ${[...new Set(missing.map((p) => p.category.code))].join(', ')}`,
    );
  }
  const counts = { created: 0, updated: 0, skipped: 0 };
  await prisma.$transaction(
    async (tx) => {
      for (const plan of plans) {
        const id = idByCode.get(plan.category.code) as number;
        counts[await upsertPlan(tx, plan, id)] += 1;
      }
    },
    { timeout: 120_000 },
  );
  console.log(
    `Applied: ${counts.created} created, ${counts.updated} updated, ${counts.skipped} skipped.`,
  );
}

async function main(): Promise<void> {
  const path = process.argv[2];
  if (!path || path.startsWith('--')) {
    throw new Error('Usage: import-recipe-cards <cards.json> [--apply]');
  }
  const plans = loadPlans(path);
  printReport(plans);
  if (!process.argv.includes('--apply')) {
    console.log('Dry run: nothing written. Pass --apply to write.');
    return;
  }
  const prisma = new PrismaClient();
  try {
    await applyPlans(prisma, plans);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
