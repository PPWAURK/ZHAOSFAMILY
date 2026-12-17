/**
 * Uploads the single-page PDF of each printed recipe card to the private
 * bucket and links it to the recipe.
 *
 *   node dist/maintenance/upload-recipe-card-pdfs.js <dir> [--apply]
 *
 * <dir> holds page-01.pdf … page-72.pdf (pdfseparate output). Dry run by
 * default. Needs MINIO_* and DATABASE_URL in the environment. Re-running
 * overwrites the same objects and links, so it is idempotent.
 */
import { statSync } from 'node:fs';
import * as path from 'node:path';
import { PrismaClient } from '@prisma/client';
import * as Minio from 'minio';
import {
  CARD_PDF_PAGE_COUNT,
  cardPdfFileName,
  cardPdfObjectKey,
  planCardPdfLinks,
} from './recipe-card-import/card-pdf-plan';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set`);
  }
  return value;
}

function assertPageFiles(dir: string): number[] {
  const pages = Array.from(
    { length: CARD_PDF_PAGE_COUNT },
    (_, index) => index + 1,
  );
  for (const page of pages) {
    const size = statSync(path.join(dir, cardPdfFileName(page))).size;
    if (size === 0) {
      throw new Error(`page ${page} is empty`);
    }
  }
  return pages;
}

function createMinioClient(): Minio.Client {
  return new Minio.Client({
    endPoint: requireEnv('MINIO_ENDPOINT'),
    port: Number(requireEnv('MINIO_PORT')),
    useSSL: process.env.MINIO_USE_SSL === 'true',
    region: process.env.MINIO_REGION ?? 'us-east-1',
    accessKey: requireEnv('MINIO_ACCESS_KEY'),
    secretKey: requireEnv('MINIO_SECRET_KEY'),
  });
}

async function main(): Promise<void> {
  const [dir, flag] = process.argv.slice(2);
  if (!dir) {
    throw new Error('usage: upload-recipe-card-pdfs <dir> [--apply]');
  }
  const apply = flag === '--apply';
  const pages = assertPageFiles(dir);

  const prisma = new PrismaClient();
  try {
    const recipes = await prisma.recipe.findMany({
      select: { id: true, name: true, sourceKey: true },
    });
    const links = planCardPdfLinks(recipes);
    const linkedPages = new Set(links.map((link) => link.page));
    const unlinked = pages.filter((page) => !linkedPages.has(page));

    console.log(`pages: ${pages.length}, recipe links: ${links.length}`);
    console.log(`pages without a recipe: ${unlinked.join(', ') || 'none'}`);

    if (!apply) {
      console.log('dry run: nothing uploaded or written. Re-run with --apply.');
      return;
    }

    const minio = createMinioClient();
    const bucket = requireEnv('MINIO_BUCKET');
    for (const page of pages) {
      await minio.fPutObject(
        bucket,
        cardPdfObjectKey(page),
        path.join(dir, cardPdfFileName(page)),
        { 'Content-Type': 'application/pdf' },
      );
    }

    await prisma.$transaction(
      links.map((link) =>
        prisma.recipe.update({
          where: { id: link.recipeId },
          data: { cardPdfObjectKey: cardPdfObjectKey(link.page) },
        }),
      ),
    );
    console.log(
      `uploaded ${pages.length} pages, linked ${links.length} recipes.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
