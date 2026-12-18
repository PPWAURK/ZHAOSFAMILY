import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, tap } from 'rxjs';
import { AUDIT_METADATA_KEY, type AuditOptions } from './audit.decorator';
import { AuditService } from './audit.service';
import type { AuditEntry } from './audit.types';

interface AuditedRequest {
  user?: { id: number };
  params?: Record<string, string>;
  body?: Record<string, unknown>;
}

const DEFAULT_TARGET_PARAM = 'id';
const INTERNAL_ERROR_STATUS = 500;

function pickBody(
  body: Record<string, unknown> | undefined,
  fields: readonly string[] | undefined,
): Record<string, unknown> {
  if (!body || !fields) {
    return {};
  }

  return Object.fromEntries(
    fields
      .filter((field) => field in body)
      .map((field) => [field, body[field]]),
  );
}

function statusOf(error: unknown): number {
  if (typeof error === 'object' && error !== null) {
    const candidate = error as { getStatus?: () => number; status?: unknown };

    if (typeof candidate.getStatus === 'function') {
      return candidate.getStatus();
    }
    if (typeof candidate.status === 'number') {
      return candidate.status;
    }
  }

  return INTERNAL_ERROR_STATUS;
}

/**
 * Writes the audit row for routes marked with @Audit. Runs after the guards,
 * so `request.user` is the authenticated caller. Fire-and-forget: the response
 * never waits for the audit insert.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly auditService: AuditService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const options = this.reflector.get<AuditOptions | undefined>(
      AUDIT_METADATA_KEY,
      context.getHandler(),
    );

    if (!options) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<AuditedRequest>();
    const base = this.buildEntry(options, request);

    return next.handle().pipe(
      tap({
        next: (result: unknown) =>
          void this.auditService.record({
            ...base,
            actorUserId:
              base.actorUserId ?? options.actorFromResult?.(result) ?? null,
            outcome: 'success',
          }),
        error: (error: unknown) =>
          void this.auditService.record({
            ...base,
            outcome: 'failure',
            metadata: { ...base.metadata, status: statusOf(error) },
          }),
      }),
    );
  }

  private buildEntry(
    options: AuditOptions,
    request: AuditedRequest,
  ): AuditEntry {
    const targetParam = options.targetParam ?? DEFAULT_TARGET_PARAM;

    return {
      action: options.action,
      actorUserId: request.user?.id ?? null,
      targetType: options.targetType,
      targetId: options.targetType ? request.params?.[targetParam] : undefined,
      metadata: pickBody(request.body, options.capture),
    };
  }
}
