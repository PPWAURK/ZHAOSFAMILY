export type AuditOutcome = 'success' | 'failure';

export interface AuditEntry {
  /** Dotted verb such as `user.role.update` (max 64 chars). */
  readonly action: string;
  readonly actorUserId?: number | null;
  readonly targetType?: string;
  readonly targetId?: string | number;
  readonly outcome?: AuditOutcome;
  /** Field names and values that changed. Credentials are redacted on write. */
  readonly metadata?: Record<string, unknown>;
}
