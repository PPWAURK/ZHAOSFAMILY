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
}

/** Records an audit row after the decorated route succeeds or fails. */
export const Audit = (options: AuditOptions): MethodDecorator =>
  SetMetadata(AUDIT_METADATA_KEY, options);
