import type { Prisma } from '@prisma/client';
import { parseJobRoles } from './recipes.service';
import type { RecipeActor } from './recipes.types';

const HEADQUARTERS_JOB_ROLE = 'holding';
const NO_MATCH: Prisma.RecipeWhereInput = { id: -1 };

/**
 * Who may see recipe cards. Headquarters sees everything, drafts included.
 * Everyone else needs a published card assigned to one of their job roles, so
 * a store manager only sees cards when the card was assigned to a role they
 * hold (e.g. store partner, regional manager). Permissions and other
 * management job titles grant nothing here.
 */
export function buildCardVisibilityWhere(
  actor: RecipeActor,
): Prisma.RecipeWhereInput {
  const roles = parseJobRoles(actor.jobRole);

  if (roles.includes(HEADQUARTERS_JOB_ROLE)) {
    return {};
  }
  if (roles.length === 0) {
    return NO_MATCH;
  }

  return {
    status: 'published',
    jobRoles: { some: { jobRole: { in: roles } } },
  };
}
