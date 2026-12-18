import { SetMetadata } from '@nestjs/common';

export const AUDIT_METADATA_KEY = 'audit';

export interface AuditOptions {
  /** Dotted verb, for example `user.role.update`. */
  readonly action: string;
  readonly targetType?: string;
  /** Route param holding the target id. Defaults to `id`. */
  readonly targetParam?: string;
  /** Body fields to keep. Everything else in the body is dropped, not stored. */
  readonly capture?: readonly string[];
  /**
   * Public routes (login, accept-invitation) have no authenticated caller on
   * the request: take the actor from the successful response instead.
   */
  readonly actorFromResult?: (result: unknown) => number | null | undefined;
}

/** Actor id from a response shaped `{ user: { id } }` (auth session, register). */
export function actorFromSessionResult(result: unknown): number | null {
  if (typeof result !== 'object' || result === null) {
    return null;
  }

  const user = (result as { user?: { id?: unknown } }).user;

  return typeof user?.id === 'number' ? user.id : null;
}

/** Records an audit row after the decorated route succeeds or fails. */
export const Audit = (options: AuditOptions): MethodDecorator =>
  SetMetadata(AUDIT_METADATA_KEY, options);
