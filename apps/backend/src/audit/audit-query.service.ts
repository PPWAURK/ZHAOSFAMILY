import { BadRequestException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  AUDIT_QUERY_DEFAULT_LIMIT,
  AUDIT_QUERY_MAX_LIMIT,
  type ListAuditLogsQueryDto,
} from './dto/list-audit-logs-query.dto';

export interface AuditLogView {
  readonly id: string;
  readonly actorUserId: number | null;
  readonly action: string;
  readonly targetType: string | null;
  readonly targetId: string | null;
  readonly outcome: string;
  readonly metadata: unknown;
  readonly ip: string | null;
  readonly userAgent: string | null;
  readonly requestId: string | null;
  readonly createdAt: string;
}

export interface AuditLogPage {
  readonly items: AuditLogView[];
  /** Pass as `cursor` to get the next (older) page; null on the last page. */
  readonly nextCursor: string | null;
}

const CURSOR_PATTERN = /^\d{1,18}$/;

type AuditRow = Awaited<
  ReturnType<PrismaService['auditLog']['findMany']>
>[number];

function toView(row: AuditRow): AuditLogView {
  return {
    id: row.id.toString(),
    actorUserId: row.actorUserId,
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId,
    outcome: row.outcome,
    metadata: row.metadata,
    ip: row.ip,
    userAgent: row.userAgent,
    requestId: row.requestId,
    createdAt: row.createdAt.toISOString(),
  };
}

function buildWhere(query: ListAuditLogsQueryDto): Prisma.AuditLogWhereInput {
  if (query.cursor !== undefined && !CURSOR_PATTERN.test(query.cursor)) {
    throw new BadRequestException('INVALID_CURSOR');
  }

  const createdAt =
    query.from || query.to
      ? {
          ...(query.from ? { gte: new Date(query.from) } : {}),
          ...(query.to ? { lte: new Date(query.to) } : {}),
        }
      : undefined;

  return {
    ...(query.actorUserId !== undefined && { actorUserId: query.actorUserId }),
    ...(query.action && { action: query.action }),
    ...(query.targetType && { targetType: query.targetType }),
    ...(query.targetId && { targetId: query.targetId }),
    ...(query.outcome && { outcome: query.outcome }),
    ...(createdAt && { createdAt }),
    ...(query.cursor !== undefined && { id: { lt: BigInt(query.cursor) } }),
  };
}

@Injectable()
export class AuditQueryService {
  constructor(private readonly prismaService: PrismaService) {}

  async list(query: ListAuditLogsQueryDto): Promise<AuditLogPage> {
    const limit = Math.min(
      query.limit ?? AUDIT_QUERY_DEFAULT_LIMIT,
      AUDIT_QUERY_MAX_LIMIT,
    );
    const rows = await this.prismaService.auditLog.findMany({
      where: buildWhere(query),
      orderBy: { id: 'desc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);

    return {
      items: page.map(toView),
      nextCursor:
        rows.length > limit ? page[page.length - 1].id.toString() : null,
    };
  }
}
