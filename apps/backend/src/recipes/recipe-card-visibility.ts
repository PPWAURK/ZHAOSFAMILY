import type { Prisma } from '@prisma/client';
import { RECIPE_PERMISSIONS, SYSTEM_PERMISSIONS } from '../auth/permissions';
import { parseJobRoles } from './recipes.service';
import type { RecipeActor } from './recipes.types';

const NO_MATCH: Prisma.RecipeWhereInput = { id: -1 };

function canSeeEveryCard(actor: RecipeActor): boolean {
  return (
    actor.permissions.includes(RECIPE_PERMISSIONS.manage) ||
    actor.permissions.includes(SYSTEM_PERMISSIONS.managePermissions)
  );
}

/**
 * Who may see recipe cards. Unlike the general recipe list, management job
 * titles (store manager, front/back manager, ...) get no automatic access:
 * only people who administer recipes see everything, everyone else needs a
 * published card assigned to one of their job roles.
 */
export function buildCardVisibilityWhere(
  actor: RecipeActor,
): Prisma.RecipeWhereInput {
  if (canSeeEveryCard(actor)) {
    return {};
  }

  const roles = parseJobRoles(actor.jobRole);
  if (roles.length === 0) {
    return NO_MATCH;
  }

  return {
    status: 'published',
    jobRoles: { some: { jobRole: { in: roles } } },
  };
}
