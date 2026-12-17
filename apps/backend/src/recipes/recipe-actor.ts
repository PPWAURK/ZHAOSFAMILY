import type { AuthService } from '../auth/auth.service';
import { parseBearerToken } from '../auth/auth-token.utils';
import type { RecipeActor } from './recipes.types';

export async function resolveRecipeActor(
  authService: AuthService,
  authorization: string | undefined,
): Promise<RecipeActor> {
  const user = await authService.getCurrentUser(
    parseBearerToken(authorization),
  );

  return {
    id: user.id,
    jobRole: user.jobRole,
    permissions: user.permissions,
  };
}
