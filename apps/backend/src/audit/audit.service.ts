import { Injectable, Logger } from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import { getRequestContext } from '../observability/request-context';
import { PrismaService } from '../prisma/prisma.service';
import { sanitizeAuditMetadata } from './audit-metadata';
import type { AuditEntry } from './audit.types';

const MAX_ACTION_LENGTH = 64;
const MAX_TARGET_TYPE_LENGTH = 40;
const MAX_TARGET_ID_LENGTH = 64;
const MAX_IP_LENGTH = 45;
const MAX_USER_AGENT_LENGTH = 255;

function fit(value: string | undefined, maxLength: number): string | null {
  return value === undefined ? null : value.slice(0, maxLength);
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prismaService: PrismaService) {}

  /**
   * Appends one audit row. Never throws: a failing audit write must not fail
   * the business request, so the error is logged and sent to Sentry instead.
   */
  async record(entry: AuditEntry): Promise<void> {
    const context = getRequestContext();

    try {
      await this.prismaService.auditLog.create({
        data: {
          actorUserId: entry.actorUserId ?? null,
          action: entry.action.slice(0, MAX_ACTION_LENGTH),
          targetType: fit(entry.targetType, MAX_TARGET_TYPE_LENGTH),
          targetId: fit(
            entry.targetId === undefined ? undefined : String(entry.targetId),
            MAX_TARGET_ID_LENGTH,
          ),
          outcome: entry.outcome ?? 'success',
          metadata: entry.metadata
            ? (sanitizeAuditMetadata(entry.metadata) as never)
            : undefined,
          ip: fit(context?.ip, MAX_IP_LENGTH),
          userAgent: fit(context?.userAgent, MAX_USER_AGENT_LENGTH),
          requestId: fit(context?.requestId, MAX_TARGET_ID_LENGTH),
        },
      });
    } catch (error) {
      this.logger.error(
        `Failed to write audit log "${entry.action}"`,
        error instanceof Error ? error.stack : String(error),
      );
      Sentry.captureException(error, {
        tags: { audit_action: entry.action.slice(0, MAX_ACTION_LENGTH) },
      });
    }
  }
}
