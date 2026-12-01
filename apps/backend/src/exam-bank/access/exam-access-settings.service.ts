import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { canTakeExams, type ExamAccessRule } from './exam-access';
import type { UpdateExamAccessDto } from './dto/update-exam-access.dto';

const SETTINGS_ID = 1;
const CACHE_MS = 10_000;

export type ExamAccessRoleView = {
  id: number;
  name: string;
  description: string | null;
  userCount: number;
};

export type ExamAccessSettingsView = ExamAccessRule & {
  allowedRoleIds: number[];
  roles: ExamAccessRoleView[];
};

function readRoleIds(value: unknown): number[] {
  return Array.isArray(value)
    ? value.map(Number).filter((id) => Number.isInteger(id))
    : [];
}

/** Who may take online exams; examiners always may. Cached briefly. */
@Injectable()
export class ExamAccessSettingsService {
  private cache: { rule: ExamAccessRule; expiresAt: number } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  private async loadRule(): Promise<ExamAccessRule> {
    const now = Date.now();
    if (this.cache && this.cache.expiresAt > now) return this.cache.rule;
    const row = await this.prisma.examAccessSetting.findUnique({
      where: { id: SETTINGS_ID },
    });
    const rule: ExamAccessRule = {
      isRestricted: row?.isRestricted ?? false,
      allowedRoleIds: readRoleIds(row?.allowedRoleIds),
    };
    this.cache = { rule, expiresAt: now + CACHE_MS };
    return rule;
  }

  async canTake(
    userId: number,
    permissions: readonly string[],
  ): Promise<boolean> {
    const rule = await this.loadRule();
    if (!rule.isRestricted) return true;
    // Skip the role lookup when a permission already settles it.
    if (canTakeExams(permissions, [], rule)) return true;
    const rows = await this.prisma.userRole.findMany({
      where: { userId },
      select: { roleId: true },
    });
    return canTakeExams(
      permissions,
      rows.map((r) => r.roleId),
      rule,
    );
  }

  async get(): Promise<ExamAccessSettingsView> {
    const [rule, roles] = await Promise.all([
      this.loadRule(),
      this.prisma.role.findMany({
        orderBy: { id: 'asc' },
        select: {
          id: true,
          name: true,
          description: true,
          _count: { select: { userRoles: true } },
        },
      }),
    ]);
    return {
      isRestricted: rule.isRestricted,
      allowedRoleIds: [...rule.allowedRoleIds],
      roles: roles.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        userCount: r._count.userRoles,
      })),
    };
  }

  async update(
    dto: UpdateExamAccessDto,
    userId: number,
  ): Promise<ExamAccessSettingsView> {
    const found = await this.prisma.role.count({
      where: { id: { in: dto.allowedRoleIds } },
    });
    if (found !== dto.allowedRoleIds.length)
      throw new BadRequestException('EXAM_ACCESS_ROLE_INVALID');
    await this.prisma.examAccessSetting.upsert({
      where: { id: SETTINGS_ID },
      create: {
        id: SETTINGS_ID,
        isRestricted: dto.isRestricted,
        allowedRoleIds: dto.allowedRoleIds,
        updatedByUserId: userId,
      },
      update: {
        isRestricted: dto.isRestricted,
        allowedRoleIds: dto.allowedRoleIds,
        updatedByUserId: userId,
      },
    });
    this.cache = null;
    return this.get();
  }
}
