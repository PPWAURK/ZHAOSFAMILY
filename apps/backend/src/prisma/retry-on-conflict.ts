import { Prisma } from '@prisma/client';

// P2002: unique constraint violated (two requests inserted the same row).
// P2034: write conflict or deadlock; MySQL asks the client to retry.
const RETRYABLE_PRISMA_CODES: ReadonlySet<string> = new Set(['P2002', 'P2034']);

function isRetryableConflict(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    RETRYABLE_PRISMA_CODES.has(error.code)
  );
}

/**
 * Runs `operation`, and runs it once more if it lost a race with a concurrent
 * request. The retry sees the other request's committed row, so it takes the
 * "update" path instead of colliding again. Only pass operations that are safe
 * to repeat from the start.
 */
export async function retryOnConflict<T>(
  operation: () => Promise<T>,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (!isRetryableConflict(error)) {
      throw error;
    }

    return operation();
  }
}
