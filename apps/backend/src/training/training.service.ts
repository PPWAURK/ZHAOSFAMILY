import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { MediaService } from '../media/media.service';
import { fixMojibakeFileName } from '../media/media-filename.utils';
import { PrismaService } from '../prisma/prisma.service';
import { retryOnConflict } from '../prisma/retry-on-conflict';
import { ACCOUNT_STATUS } from '../auth/account-status';
import { JOB_ROLE_VALUES } from '../auth/job-roles';
import { newTrainingMaterialNotification } from '../notifications/notification-content';
import { NotificationsService } from '../notifications/notifications.service';
import type { NotificationLanguage } from '../notifications/notification-content';
import { normalizeLanguage } from '../notifications/notification-content';
import { TrainingBadgeService } from './training-badge.service';
import { TRAINING_COURSE_CATALOG } from './training-catalog';
import type { CreateTrainingMaterialDto } from './dto/create-training-material.dto';
import type { CreateTrainingPositionDto } from './dto/create-training-position.dto';
import type { ListTrainingCoursesQueryDto } from './dto/list-training-courses-query.dto';
import type { ListTrainingMaterialsQueryDto } from './dto/list-training-materials-query.dto';
import type { UpdateTrainingMaterialDto } from './dto/update-training-material.dto';
import type { UpdateTrainingPositionDto } from './dto/update-training-position.dto';
import type { UpdateTrainingProgressDto } from './dto/update-training-progress.dto';
import type {
  TrainingDiagnostics,
  TrainingCourseItem,
  TrainingMaterialItem,
  TrainingMaterialProgressItem,
  TrainingJobRolePositionItem,
  TrainingMyPlan,
  TrainingPlanMaterialItem,
  TrainingPositionItem,
  TrainingResolvePreview,
  TrainingStoreProgress,
} from './training.types';
import {
  ALL_POSITION_CODE,
  getRoleValues,
  resolveTrainingMaterialRecipients,
  resolveTrainingPositionCodes,
} from './training-position-resolver';
import type { TrainingJobRolePositionRow } from './training-position-resolver';

const MATERIAL_POSITIONS_INCLUDE = {
  positions: { select: { positionId: true } },
} as const;

type TrainingMaterialRow = {
  id: number;
  positionId: string;
  positions?: { positionId: string }[];
  type: string;
  isRequired: boolean;
  isPrintable: boolean;
  title: string;
  description: string | null;
  originalName: string;
  mimeType: string;
  sizeBytes: bigint;
  bucket: string;
  objectKey: string;
  createdAt: Date;
  updatedAt: Date;
};

type TrainingPositionRow = {
  code: string;
  nameZh: string;
  nameEn: string;
  nameFr: string;
  parentCode: string | null;
  isActive: boolean;
  sortOrder: number;
};

type TrainingMaterialProgressRow = {
  materialId: number;
  status: string;
  progressPct: number;
  lastOpenedAt: Date;
  completedAt: Date | null;
};

type StoreTrainingProgressRow = TrainingMaterialProgressRow & {
  userId: number;
};

type TrainingUserScope = {
  id: number;
  jobRole: string | null;
};

type TrainingStoreViewer = TrainingUserScope & {
  restaurantId: number;
  store: {
    id: number;
    name: string;
  };
  permissions: string[];
};

type TrainingStoreUserRow = {
  id: number;
  name: string;
  email: string;
  jobRole: string | null;
  restaurant: {
    id: number;
    name: string;
  };
};

type TrainingStoreProgressScope = {
  userWhere: Prisma.UserWhereInput;
  restaurant: {
    id: number;
    name: string;
  };
};

const MATERIAL_DOWNLOAD_TTL_SECONDS = 300;
const HOLDING_JOB_ROLE = 'holding';
const STORE_MANAGER_JOB_ROLE = 'store-manager';
const REGIONAL_MANAGER_JOB_ROLE = 'regional-manager';
const STORE_MANAGER_PARTNER_POSITION_CODE = 'STORE_MANAGER_PARTNER';
const TRAINING_JOB_ROLE_VALUES = [
  ...JOB_ROLE_VALUES,
  STORE_MANAGER_PARTNER_POSITION_CODE,
] as const;
const TRAINING_JOB_ROLE_VALUE_SET = new Set<string>(TRAINING_JOB_ROLE_VALUES);
const SYSTEM_POSITION_CODES = new Set([
  ALL_POSITION_CODE,
  'FRONT_OF_HOUSE',
  'KITCHEN',
  'SM',
  'STORE_MANAGER_PARTNER',
  'RM',
  'HOLDING',
  'FRONT_HOST',
  'FRONT_CASHIER',
  'FRONT_SERVER',
  'FRONT_PACKING',
  'FRONT_VERSATILE',
  'FRONT_BAR',
  'FRONT_MANAGER',
  'FRONT_ASSISTANT',
  'KITCHEN_MANAGER',
  'KITCHEN_ASSISTANT',
  'KITCHEN_DISHWASHING',
  'KITCHEN_NOODLE_STATION',
  'KITCHEN_HOT_APPETIZERS',
  'KITCHEN_COLD_APPETIZERS',
  'KITCHEN_RICE',
  'KITCHEN_PREPARATION',
  'KITCHEN_VERSATILE',
]);

/** Primary position first, then the rest of the join rows, de-duplicated. */
function getMaterialPositionIds(row: {
  positionId: string;
  positions?: { positionId: string }[];
}): string[] {
  return [
    ...new Set([
      row.positionId,
      ...(row.positions ?? []).map((position) => position.positionId),
    ]),
  ];
}

/**
 * Normalises the requested positions of a create/update payload: the new
 * `positionIds` list wins, the legacy single `positionId` is still accepted.
 * The first entry becomes the material's primary position.
 */
function resolveRequestedPositionIds(dto: {
  positionId?: string;
  positionIds?: string[];
}): string[] {
  const requested = dto.positionIds ?? (dto.positionId ? [dto.positionId] : []);
  const unique = [...new Set(requested)];

  if (unique.length === 0) {
    throw new BadRequestException('INVALID_TRAINING_POSITION');
  }

  return unique;
}

function toTrainingMaterialItem(
  row: TrainingMaterialRow,
): TrainingMaterialItem {
  return {
    id: row.id,
    positionId: row.positionId,
    positionIds: getMaterialPositionIds(row),
    type: row.type,
    isRequired: row.isRequired,
    isPrintable: row.isPrintable,
    title: row.title,
    description: row.description,
    originalName: fixMojibakeFileName(row.originalName),
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes.toString(),
    bucket: row.bucket,
    objectKey: row.objectKey,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toPositionNode(row: TrainingPositionRow): TrainingPositionItem {
  return {
    code: row.code,
    name: {
      zh: row.nameZh,
      en: row.nameEn,
      fr: row.nameFr,
    },
    parentCode: row.parentCode,
    isActive: row.isActive,
    sortOrder: row.sortOrder,
    children: [],
  };
}

function toProgressItem(
  row: TrainingMaterialProgressRow,
): TrainingMaterialProgressItem {
  const status =
    row.status === 'completed' || row.status === 'in_progress'
      ? row.status
      : 'not_started';

  return {
    materialId: row.materialId,
    status,
    progressPct: row.progressPct,
    lastOpenedAt: row.lastOpenedAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
  };
}

function buildPositionTree(
  rows: TrainingPositionRow[],
): TrainingPositionItem[] {
  const nodes = new Map<string, TrainingPositionItem>();

  for (const row of rows) {
    nodes.set(row.code, toPositionNode(row));
  }

  const roots: TrainingPositionItem[] = [];

  for (const node of nodes.values()) {
    if (node.parentCode && nodes.has(node.parentCode)) {
      nodes.get(node.parentCode)?.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

function hasJobRole(jobRole: string | null, expectedRole: string): boolean {
  return getRoleValues(jobRole).includes(expectedRole);
}

function isHoldingJobRole(jobRole: string | null): boolean {
  return `${jobRole || ''}`.toLowerCase() === HOLDING_JOB_ROLE;
}

function buildProgressMap(
  rows: TrainingMaterialProgressRow[],
): Map<number, TrainingMaterialProgressItem> {
  return new Map(rows.map((row) => [row.materialId, toProgressItem(row)]));
}

function buildPassedQuizMaterialIds(
  rows: { quiz: { materialId: number } }[],
): Set<number> {
  return new Set(rows.map((row) => row.quiz.materialId));
}

function buildUserMaterialKey(userId: number, materialId: number): string {
  return `${userId}:${materialId}`;
}

function isEffectivelyCompleted(
  progress: TrainingMaterialProgressItem,
  materialId: number,
  quizMaterialIds: Set<number>,
  passedQuizMaterialIds: Set<number>,
): boolean {
  if (progress.status !== 'completed') {
    return false;
  }

  if (!quizMaterialIds.has(materialId)) {
    return true;
  }

  return passedQuizMaterialIds.has(materialId);
}

function normalizeQuizGatedProgress(
  materialId: number,
  progress: TrainingMaterialProgressItem,
  quizMaterialIds: Set<number>,
  passedQuizMaterialIds: Set<number>,
): TrainingMaterialProgressItem {
  if (
    isEffectivelyCompleted(
      progress,
      materialId,
      quizMaterialIds,
      passedQuizMaterialIds,
    )
  ) {
    return progress;
  }

  if (quizMaterialIds.has(materialId) && progress.status === 'completed') {
    return {
      ...progress,
      status: 'in_progress',
      progressPct: Math.min(progress.progressPct, 99),
      completedAt: null,
    };
  }

  return progress;
}

function getDefaultProgress(materialId: number): TrainingMaterialProgressItem {
  return {
    materialId,
    status: 'not_started',
    progressPct: 0,
    lastOpenedAt: null,
    completedAt: null,
  };
}

function toPlanMaterialItem(
  material: TrainingMaterialItem,
  progressByMaterialId: Map<number, TrainingMaterialProgressItem>,
  quizMaterialIds: Set<number>,
  passedQuizMaterialIds: Set<number>,
): TrainingPlanMaterialItem {
  const progress =
    progressByMaterialId.get(material.id) ?? getDefaultProgress(material.id);

  return {
    ...material,
    progress: normalizeQuizGatedProgress(
      material.id,
      progress,
      quizMaterialIds,
      passedQuizMaterialIds,
    ),
    hasQuiz: quizMaterialIds.has(material.id),
  };
}

function calculateCompletionPercent(total: number, completed: number): number {
  if (total === 0) {
    return 100;
  }

  return Math.round((completed / total) * 100);
}

function getLatestIsoDate(dates: (Date | null)[]): string | null {
  const latest = dates
    .filter((date): date is Date => date !== null)
    .sort((left, right) => right.getTime() - left.getTime())[0];

  return latest ? latest.toISOString() : null;
}

@Injectable()
export class TrainingService {
  private readonly logger = new Logger(TrainingService.name);

  constructor(
    private readonly prismaService: PrismaService,
    private readonly mediaService: MediaService,
    private readonly badgeService: TrainingBadgeService,
    private readonly notificationsService: NotificationsService,
  ) {}

  listCourses(query: ListTrainingCoursesQueryDto): TrainingCourseItem[] {
    return TRAINING_COURSE_CATALOG.filter((course) => {
      if (query.section !== undefined && course.section !== query.section) {
        return false;
      }

      if (query.status !== undefined && course.status !== query.status) {
        return false;
      }

      return true;
    });
  }

  getCourse(courseId: string): TrainingCourseItem {
    const course = TRAINING_COURSE_CATALOG.find((item) => item.id === courseId);

    if (!course) {
      throw new NotFoundException('TRAINING_COURSE_NOT_FOUND');
    }

    return course;
  }

  async listPositions(): Promise<TrainingPositionItem[]> {
    const rows = await this.prismaService.trainingPosition.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
    });

    return buildPositionTree(rows);
  }

  async listManagedPositions(): Promise<TrainingPositionItem[]> {
    const rows = await this.prismaService.trainingPosition.findMany({
      orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
    });

    return buildPositionTree(rows);
  }

  async createPosition(
    dto: CreateTrainingPositionDto,
  ): Promise<TrainingPositionItem> {
    await this.ensurePositionCodeIsAvailable(dto.code);
    await this.ensureParentPosition(dto.parentCode);

    const row = await this.prismaService.trainingPosition.create({
      data: {
        code: dto.code,
        nameZh: dto.nameZh,
        nameEn: dto.nameEn,
        nameFr: dto.nameFr,
        parentCode: dto.parentCode,
        isActive: true,
        sortOrder: dto.sortOrder,
      },
    });

    return toPositionNode(row);
  }

  async updatePosition(
    code: string,
    dto: UpdateTrainingPositionDto,
  ): Promise<TrainingPositionItem> {
    const current = await this.getPositionRow(code);

    if (code === 'ALL' && dto.isActive === false) {
      throw new BadRequestException('TRAINING_ALL_POSITION_REQUIRED');
    }

    if (current.parentCode === null && dto.parentCode !== undefined) {
      throw new BadRequestException('TRAINING_BASE_POSITION_PARENT_LOCKED');
    }

    if (dto.parentCode !== undefined) {
      await this.ensureValidParentChange(code, dto.parentCode);
    }

    const row = await this.prismaService.trainingPosition.update({
      where: { code },
      data: {
        ...(dto.nameZh !== undefined ? { nameZh: dto.nameZh } : {}),
        ...(dto.nameEn !== undefined ? { nameEn: dto.nameEn } : {}),
        ...(dto.nameFr !== undefined ? { nameFr: dto.nameFr } : {}),
        ...(dto.parentCode !== undefined ? { parentCode: dto.parentCode } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });

    return toPositionNode(row);
  }

  async deletePosition(
    code: string,
  ): Promise<{ message: 'TRAINING_POSITION_DELETED' }> {
    await this.getPositionRow(code);

    if (SYSTEM_POSITION_CODES.has(code)) {
      throw new BadRequestException('TRAINING_SYSTEM_POSITION_CANNOT_DELETE');
    }

    const [childCount, materialCount, mappingCount] = await Promise.all([
      this.prismaService.trainingPosition.count({
        where: { parentCode: code },
      }),
      this.prismaService.trainingMaterialPosition.count({
        where: { positionId: code },
      }),
      this.prismaService.trainingJobRolePosition.count({
        where: { positionCode: code },
      }),
    ]);

    if (childCount > 0) {
      throw new BadRequestException('TRAINING_POSITION_HAS_CHILDREN');
    }

    if (materialCount > 0) {
      throw new BadRequestException('TRAINING_POSITION_HAS_MATERIALS');
    }

    if (mappingCount > 0) {
      throw new BadRequestException('TRAINING_POSITION_HAS_JOB_ROLE_MAPPINGS');
    }

    await this.prismaService.trainingPosition.delete({
      where: { code },
    });

    return { message: 'TRAINING_POSITION_DELETED' };
  }

  async listMaterials(
    query: ListTrainingMaterialsQueryDto,
  ): Promise<TrainingMaterialItem[]> {
    const searchText = query.q?.trim();
    const rows = await this.prismaService.trainingMaterial.findMany({
      where: {
        ...(query.positionId !== undefined
          ? { positions: { some: { positionId: query.positionId } } }
          : {}),
        ...(query.type !== undefined ? { type: query.type } : {}),
        ...(searchText
          ? {
              OR: [
                { title: { contains: searchText } },
                { description: { contains: searchText } },
                { originalName: { contains: searchText } },
              ],
            }
          : {}),
      },
      include: MATERIAL_POSITIONS_INCLUDE,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });

    return rows.map(toTrainingMaterialItem);
  }

  async getMaterial(id: number): Promise<TrainingMaterialItem> {
    const row = await this.prismaService.trainingMaterial.findUnique({
      where: { id },
      include: MATERIAL_POSITIONS_INCLUDE,
    });

    if (!row) {
      throw new NotFoundException('TRAINING_MATERIAL_NOT_FOUND');
    }

    return toTrainingMaterialItem(row);
  }

  async getMaterialDownload(
    id: number,
  ): Promise<{ url: string; fileName: string; expiresAt: string }> {
    const material = await this.getMaterial(id);
    const fileName = material.originalName || `material-${material.id}`;
    const url = await this.mediaService.getSignedUrl(
      material.objectKey,
      MATERIAL_DOWNLOAD_TTL_SECONDS,
      {
        'response-content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      },
    );

    return {
      url,
      fileName,
      expiresAt: new Date(
        Date.now() + MATERIAL_DOWNLOAD_TTL_SECONDS * 1000,
      ).toISOString(),
    };
  }

  async listProgressForUser(
    userId: number,
  ): Promise<TrainingMaterialProgressItem[]> {
    const rows = await this.prismaService.trainingMaterialProgress.findMany({
      where: { userId },
      select: {
        materialId: true,
        status: true,
        progressPct: true,
        lastOpenedAt: true,
        completedAt: true,
      },
      orderBy: [{ lastOpenedAt: 'desc' }],
    });

    return rows.map(toProgressItem);
  }

  async getMyPlan(user: TrainingUserScope): Promise<TrainingMyPlan> {
    const [positions, mappings] = await Promise.all([
      this.listActivePositionRows(),
      this.listJobRolePositionRows(),
    ]);
    const { positionCodes } = resolveTrainingPositionCodes(
      user.jobRole,
      positions,
      mappings,
    );
    const materials = await this.listMaterialsForPositionCodes(positionCodes);
    const materialIds = materials.map((material) => material.id);
    const progressRows =
      await this.prismaService.trainingMaterialProgress.findMany({
        where: {
          userId: user.id,
          materialId: {
            in: materialIds,
          },
        },
        select: {
          materialId: true,
          status: true,
          progressPct: true,
          lastOpenedAt: true,
          completedAt: true,
        },
      });
    const quizRows = await this.prismaService.trainingQuiz.findMany({
      where: { materialId: { in: materialIds } },
      select: { materialId: true },
    });
    const passedQuizAttemptRows =
      await this.prismaService.trainingQuizAttempt.findMany({
        where: {
          userId: user.id,
          passed: true,
          quiz: { materialId: { in: materialIds } },
        },
        select: { quiz: { select: { materialId: true } } },
      });
    const quizMaterialIds = new Set(quizRows.map((quiz) => quiz.materialId));
    const passedQuizMaterialIds = buildPassedQuizMaterialIds(
      passedQuizAttemptRows,
    );
    const progressByMaterialId = buildProgressMap(progressRows);
    const materialItems = materials.map((material) =>
      toPlanMaterialItem(
        material,
        progressByMaterialId,
        quizMaterialIds,
        passedQuizMaterialIds,
      ),
    );
    const required = materialItems.filter((material) => material.isRequired);
    const requiredCompleted = required.filter(
      (material) => material.progress.status === 'completed',
    ).length;

    return {
      positionCodes,
      required,
      optional: materialItems.filter((material) => !material.isRequired),
      summary: {
        requiredTotal: required.length,
        requiredCompleted,
        completionPercent: calculateCompletionPercent(
          required.length,
          requiredCompleted,
        ),
      },
    };
  }

  async getStoreProgress(
    viewer: TrainingStoreViewer,
  ): Promise<TrainingStoreProgress> {
    if (!this.canViewStoreProgress(viewer)) {
      throw new ForbiddenException('INSUFFICIENT_PERMISSIONS');
    }

    const scope = await this.getStoreProgressScope(viewer);
    const [positions, mappings, materials, users] = await Promise.all([
      this.listActivePositionRows(),
      this.listJobRolePositionRows(),
      this.listRequiredMaterials(),
      this.prismaService.user.findMany({
        where: {
          ...scope.userWhere,
          accountStatus: ACCOUNT_STATUS.approved,
        },
        select: {
          id: true,
          name: true,
          email: true,
          jobRole: true,
          restaurant: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: [{ id: 'asc' }],
      }),
    ]);
    const materialIds = materials.map((material) => material.id);
    const userIds = users.map((user) => user.id);
    const progressRows =
      await this.prismaService.trainingMaterialProgress.findMany({
        where: {
          userId: {
            in: userIds,
          },
          materialId: {
            in: materialIds,
          },
        },
        select: {
          userId: true,
          materialId: true,
          status: true,
          progressPct: true,
          lastOpenedAt: true,
          completedAt: true,
        },
      });
    const quizRows = await this.prismaService.trainingQuiz.findMany({
      where: { materialId: { in: materialIds } },
      select: { materialId: true },
    });
    const quizMaterialIds = new Set(quizRows.map((quiz) => quiz.materialId));
    const passedQuizAttemptRows =
      await this.prismaService.trainingQuizAttempt.findMany({
        where: {
          userId: { in: userIds },
          passed: true,
          quiz: { materialId: { in: materialIds } },
        },
        select: {
          userId: true,
          quiz: { select: { materialId: true } },
        },
      });
    const passedQuizMaterialKeys = new Set(
      passedQuizAttemptRows.map((row) =>
        buildUserMaterialKey(row.userId, row.quiz.materialId),
      ),
    );
    const usersProgress = users.map((user) =>
      this.toStoreProgressUser(
        user,
        positions,
        mappings,
        materials,
        progressRows,
        quizMaterialIds,
        passedQuizMaterialKeys,
      ),
    );
    const completedEmployeeCount = usersProgress.filter(
      (user) => user.requiredTotal > 0 && user.completionPercent === 100,
    ).length;
    const totalCompletionPercent = usersProgress.reduce(
      (sum, user) => sum + user.completionPercent,
      0,
    );

    return {
      restaurant: scope.restaurant,
      users: usersProgress,
      summary: {
        employeeCount: usersProgress.length,
        completedEmployeeCount,
        averageCompletionPercent:
          usersProgress.length === 0
            ? 100
            : Math.round(totalCompletionPercent / usersProgress.length),
      },
    };
  }

  async updateProgress(
    userId: number,
    materialId: number,
    dto: UpdateTrainingProgressDto,
  ): Promise<TrainingMaterialProgressItem> {
    await this.getMaterial(materialId);

    // A material gated by a quiz can only be completed by passing the quiz
    // (see TrainingQuizService); the viewer flow may only advance it to
    // "in_progress" so watching alone never marks it done.
    const quiz = await this.prismaService.trainingQuiz.findUnique({
      where: { materialId },
      select: { id: true },
    });
    const requestedStatus =
      quiz && dto.status === 'completed' ? 'in_progress' : dto.status;

    const progressKey = {
      userId_materialId: {
        userId,
        materialId,
      },
    };

    // Two requests for the same user and material can both see "no row yet"
    // and both insert, so one hits unique(userId, materialId) (P2002,
    // ZHAO-BACKEND-4). The whole transaction is retried once; the second
    // attempt sees the committed row and updates it.
    const row = await retryOnConflict(() =>
      this.prismaService.$transaction(async (tx) => {
        const existing = await tx.trainingMaterialProgress.findUnique({
          where: progressKey,
          select: {
            status: true,
            completedAt: true,
          },
        });

        const keepCompleted =
          existing?.status === 'completed' && requestedStatus !== 'completed';
        const cappedPct = quiz
          ? Math.min(dto.progressPct ?? 10, 99)
          : dto.progressPct;
        const progressPct = keepCompleted
          ? 100
          : requestedStatus === 'completed'
            ? 100
            : Math.max(cappedPct ?? 10, 1);
        const status = keepCompleted
          ? 'completed'
          : (requestedStatus ??
            (progressPct >= 100 ? 'completed' : 'in_progress'));
        const completedAt = status === 'completed' ? new Date() : null;
        const finalCompletedAt = keepCompleted
          ? (existing?.completedAt ?? completedAt)
          : completedAt;

        return tx.trainingMaterialProgress.upsert({
          where: progressKey,
          create: {
            userId,
            materialId,
            status,
            progressPct,
            completedAt: finalCompletedAt,
          },
          update: {
            status,
            progressPct,
            completedAt: finalCompletedAt,
            lastOpenedAt: new Date(),
          },
          select: {
            materialId: true,
            status: true,
            progressPct: true,
            lastOpenedAt: true,
            completedAt: true,
          },
        });
      }),
    );

    if (row.status === 'completed') {
      await this.badgeService.evaluateForMaterial(userId, materialId);
    }

    return toProgressItem(row);
  }

  async getDiagnostics(): Promise<TrainingDiagnostics> {
    const [positions, mappings, materials] = await Promise.all([
      this.listActivePositionRows(),
      this.listJobRolePositionRows(),
      this.prismaService.trainingMaterial.findMany({
        select: {
          id: true,
          positionId: true,
          isRequired: true,
          positions: { select: { positionId: true } },
        },
      }),
    ]);
    const mappedRoles = new Set(mappings.map((mapping) => mapping.jobRole));
    const positionCodes = new Set(positions.map((position) => position.code));
    const materialPositionCodes = new Set(
      materials.flatMap(getMaterialPositionIds),
    );

    return {
      unmappedJobRoles: TRAINING_JOB_ROLE_VALUES.filter(
        (role) => !mappedRoles.has(role),
      ),
      positionsWithoutMaterials: positions
        .filter((position) => !materialPositionCodes.has(position.code))
        .map((position) => position.code),
      orphanMaterials: [
        ...new Set(
          materials
            .flatMap(getMaterialPositionIds)
            .filter((code) => !positionCodes.has(code)),
        ),
      ],
      rolesResolvingToEmpty: this.getRolesResolvingToEmpty(
        positions,
        mappings,
        materials,
      ),
    };
  }

  async getResolvePreview(
    jobRole: string | null,
  ): Promise<TrainingResolvePreview> {
    const [positions, mappings] = await Promise.all([
      this.listActivePositionRows(),
      this.listJobRolePositionRows(),
    ]);
    const result = resolveTrainingPositionCodes(jobRole, positions, mappings);
    const materials = await this.listMaterialsForPositionCodes(
      result.positionCodes,
    );

    return {
      jobRole,
      positionCodes: result.positionCodes,
      requiredCount: materials.filter((material) => material.isRequired).length,
      optionalCount: materials.filter((material) => !material.isRequired)
        .length,
      warnings: result.warnings,
    };
  }

  async listJobRolePositions(): Promise<TrainingJobRolePositionItem[]> {
    return this.listJobRolePositionRows();
  }

  async upsertJobRolePosition(
    jobRole: string,
    dto: {
      positionCode: string;
      includeDescendants?: boolean;
      grantsAllPositions?: boolean;
    },
  ): Promise<TrainingJobRolePositionItem> {
    this.ensureKnownJobRole(jobRole);
    await this.ensureActiveMaterialPosition(dto.positionCode);

    const data = {
      positionCode: dto.positionCode,
      includeDescendants: dto.includeDescendants ?? false,
      grantsAllPositions: dto.grantsAllPositions ?? false,
    };

    return this.prismaService.trainingJobRolePosition.upsert({
      where: { jobRole },
      create: { jobRole, ...data },
      update: data,
      select: {
        jobRole: true,
        positionCode: true,
        includeDescendants: true,
        grantsAllPositions: true,
      },
    });
  }

  async deleteJobRolePosition(
    jobRole: string,
  ): Promise<{ message: 'TRAINING_JOB_ROLE_POSITION_DELETED' }> {
    this.ensureKnownJobRole(jobRole);
    const existing =
      await this.prismaService.trainingJobRolePosition.findUnique({
        where: { jobRole },
        select: { jobRole: true },
      });

    if (!existing) {
      throw new NotFoundException('TRAINING_JOB_ROLE_POSITION_NOT_FOUND');
    }

    await this.prismaService.trainingJobRolePosition.delete({
      where: { jobRole },
    });

    return { message: 'TRAINING_JOB_ROLE_POSITION_DELETED' };
  }

  private ensureKnownJobRole(jobRole: string): void {
    if (!TRAINING_JOB_ROLE_VALUE_SET.has(jobRole)) {
      throw new BadRequestException('INVALID_JOB_ROLE');
    }
  }

  async createMaterial(
    dto: CreateTrainingMaterialDto,
  ): Promise<TrainingMaterialItem> {
    const positionIds = resolveRequestedPositionIds(dto);
    await this.ensureActiveMaterialPositions(positionIds);
    this.ensureMaterialCanBePrinted(dto.isPrintable, dto.mimeType);

    const row = await this.prismaService.trainingMaterial.create({
      include: MATERIAL_POSITIONS_INCLUDE,
      data: {
        positionId: positionIds[0],
        positions: {
          create: positionIds.map((positionId) => ({ positionId })),
        },
        type: dto.type,
        isRequired: dto.isRequired ?? false,
        isPrintable: dto.isPrintable ?? false,
        title: dto.title,
        description: dto.description ?? null,
        originalName: fixMojibakeFileName(dto.originalName),
        mimeType: dto.mimeType,
        sizeBytes: BigInt(dto.sizeBytes),
        bucket: dto.bucket,
        objectKey: dto.objectKey,
      },
    });

    if (dto.notifyUsers !== false) {
      await this.notifyNewTrainingMaterial(row.id, positionIds, row.title);
    }

    return toTrainingMaterialItem(row);
  }

  /**
   * Best-effort push to every approved user whose training plan includes the
   * new material's position. Push failures must not fail the upload, so errors
   * are swallowed after logging.
   */
  private async notifyNewTrainingMaterial(
    materialId: number,
    positionCodes: string[],
    title: string,
  ): Promise<void> {
    try {
      const [positions, mappings, users] = await Promise.all([
        this.listActivePositionRows(),
        this.listJobRolePositionRows(),
        this.prismaService.user.findMany({
          where: { accountStatus: ACCOUNT_STATUS.approved },
          select: { id: true, jobRole: true, preferredLanguage: true },
        }),
      ]);

      const recipients = resolveTrainingMaterialRecipients(
        positionCodes,
        positions,
        mappings,
        users,
      );
      if (recipients.length === 0) {
        return;
      }

      const idsByLanguage = new Map<NotificationLanguage, number[]>();
      for (const recipient of recipients) {
        const language = normalizeLanguage(recipient.preferredLanguage);
        const ids = idsByLanguage.get(language) ?? [];
        ids.push(recipient.id);
        idsByLanguage.set(language, ids);
      }

      await Promise.all(
        [...idsByLanguage].map(([language, ids]) =>
          this.notificationsService.sendToUsers(
            ids,
            newTrainingMaterialNotification(language, materialId, title),
          ),
        ),
      );
    } catch (error) {
      this.logger.warn(
        `Failed to send new-training-material push for material ${materialId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  async updateMaterial(
    id: number,
    dto: UpdateTrainingMaterialDto,
  ): Promise<TrainingMaterialItem> {
    const existing = await this.getMaterial(id);

    const positionIds =
      dto.positionIds !== undefined || dto.positionId !== undefined
        ? resolveRequestedPositionIds(dto)
        : null;
    if (positionIds) {
      await this.ensureActiveMaterialPositions(positionIds);
    }
    this.ensureMaterialCanBePrinted(dto.isPrintable, existing.mimeType);

    const row = await this.prismaService.trainingMaterial.update({
      where: { id },
      include: MATERIAL_POSITIONS_INCLUDE,
      data: {
        ...(positionIds
          ? {
              positionId: positionIds[0],
              positions: {
                deleteMany: {},
                create: positionIds.map((positionId) => ({ positionId })),
              },
            }
          : {}),
        ...(dto.type !== undefined ? { type: dto.type } : {}),
        ...(dto.isRequired !== undefined ? { isRequired: dto.isRequired } : {}),
        ...(dto.isPrintable !== undefined
          ? { isPrintable: dto.isPrintable }
          : {}),
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description || null }
          : {}),
      },
    });

    return toTrainingMaterialItem(row);
  }

  private ensureMaterialCanBePrinted(
    isPrintable: boolean | undefined,
    mimeType: string,
  ): void {
    if (isPrintable && mimeType.toLowerCase() !== 'application/pdf') {
      throw new BadRequestException('ONLY_PDF_MATERIALS_CAN_BE_PRINTABLE');
    }
  }

  async deleteMaterial(
    id: number,
  ): Promise<{ message: 'TRAINING_MATERIAL_DELETED' }> {
    const material = await this.getMaterial(id);

    await this.mediaService.deleteFile(material.objectKey);
    await this.prismaService.trainingMaterial.delete({
      where: { id },
    });

    return { message: 'TRAINING_MATERIAL_DELETED' };
  }

  private async ensurePositionCodeIsAvailable(code: string): Promise<void> {
    const existing = await this.prismaService.trainingPosition.findUnique({
      where: { code },
      select: { code: true },
    });

    if (existing) {
      throw new ConflictException('TRAINING_POSITION_CODE_EXISTS');
    }
  }

  private async ensureParentPosition(parentCode: string): Promise<void> {
    const parent = await this.prismaService.trainingPosition.findUnique({
      where: { code: parentCode },
    });

    if (!parent || !parent.isActive || parent.parentCode !== null) {
      throw new BadRequestException('INVALID_TRAINING_POSITION_PARENT');
    }
  }

  private async ensureValidParentChange(
    code: string,
    parentCode: string,
  ): Promise<void> {
    if (code === parentCode) {
      throw new BadRequestException('INVALID_TRAINING_POSITION_PARENT');
    }

    await this.ensureParentPosition(parentCode);

    const descendants = await this.getDescendantCodes(code);
    if (descendants.has(parentCode)) {
      throw new BadRequestException('INVALID_TRAINING_POSITION_PARENT');
    }
  }

  private async getDescendantCodes(code: string): Promise<Set<string>> {
    const rows = await this.prismaService.trainingPosition.findMany({
      select: { code: true, parentCode: true },
    });
    const descendants = new Set<string>();
    const queue = [code];

    while (queue.length > 0) {
      const parentCode = queue.shift();
      const children = rows.filter((row) => row.parentCode === parentCode);

      for (const child of children) {
        descendants.add(child.code);
        queue.push(child.code);
      }
    }

    return descendants;
  }

  private async ensureActiveMaterialPositions(codes: string[]): Promise<void> {
    for (const code of codes) {
      await this.ensureActiveMaterialPosition(code);
    }
  }

  private async ensureActiveMaterialPosition(code: string): Promise<void> {
    const position = await this.prismaService.trainingPosition.findUnique({
      where: { code },
      select: { isActive: true },
    });

    if (!position || !position.isActive) {
      throw new BadRequestException('TRAINING_POSITION_NOT_FOUND');
    }
  }

  private async getPositionRow(code: string): Promise<TrainingPositionRow> {
    const row = await this.prismaService.trainingPosition.findUnique({
      where: { code },
    });

    if (!row) {
      throw new NotFoundException('TRAINING_POSITION_NOT_FOUND');
    }

    return row;
  }

  private async listActivePositionRows(): Promise<TrainingPositionRow[]> {
    return this.prismaService.trainingPosition.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
    });
  }

  private async listJobRolePositionRows(): Promise<
    TrainingJobRolePositionRow[]
  > {
    return this.prismaService.trainingJobRolePosition.findMany({
      select: {
        jobRole: true,
        positionCode: true,
        includeDescendants: true,
        grantsAllPositions: true,
      },
      orderBy: [{ jobRole: 'asc' }],
    });
  }

  private async listMaterialsForPositionCodes(
    positionCodes: string[],
  ): Promise<TrainingMaterialItem[]> {
    const rows = await this.prismaService.trainingMaterial.findMany({
      where: {
        positions: { some: { positionId: { in: positionCodes } } },
      },
      include: MATERIAL_POSITIONS_INCLUDE,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });

    return rows.map(toTrainingMaterialItem);
  }

  private async listRequiredMaterials(): Promise<TrainingMaterialItem[]> {
    const rows = await this.prismaService.trainingMaterial.findMany({
      where: { isRequired: true },
      include: MATERIAL_POSITIONS_INCLUDE,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });

    return rows.map(toTrainingMaterialItem);
  }

  private canViewStoreProgress(viewer: TrainingStoreViewer): boolean {
    return (
      isHoldingJobRole(viewer.jobRole) ||
      hasJobRole(viewer.jobRole, STORE_MANAGER_JOB_ROLE) ||
      hasJobRole(viewer.jobRole, REGIONAL_MANAGER_JOB_ROLE)
    );
  }

  private async getStoreProgressScope(
    viewer: TrainingStoreViewer,
  ): Promise<TrainingStoreProgressScope> {
    if (isHoldingJobRole(viewer.jobRole)) {
      return {
        userWhere: {
          jobRole: {
            not: HOLDING_JOB_ROLE,
          },
        },
        restaurant: {
          id: 0,
          name: '全部门店',
        },
      };
    }

    if (hasJobRole(viewer.jobRole, REGIONAL_MANAGER_JOB_ROLE)) {
      const restaurantIds = await this.findRegionalManagedRestaurantIds(
        viewer.id,
      );

      return {
        userWhere: {
          restaurantId: {
            in: restaurantIds,
          },
        },
        restaurant: {
          id: 0,
          name: '负责门店',
        },
      };
    }

    return {
      userWhere: {
        restaurantId: viewer.restaurantId,
      },
      restaurant: {
        id: viewer.store.id,
        name: viewer.store.name,
      },
    };
  }

  private async findRegionalManagedRestaurantIds(
    viewerId: number,
  ): Promise<number[]> {
    const rows = await this.prismaService.legacyUserManagedRestaurant.findMany({
      where: {
        userId: viewerId,
      },
      select: {
        restaurantId: true,
      },
      orderBy: {
        restaurantId: 'asc',
      },
    });

    return rows.map((row) => row.restaurantId);
  }

  private toStoreProgressUser(
    user: TrainingStoreUserRow,
    positions: TrainingPositionRow[],
    mappings: TrainingJobRolePositionRow[],
    materials: TrainingMaterialItem[],
    progressRows: StoreTrainingProgressRow[],
    quizMaterialIds: Set<number>,
    passedQuizMaterialKeys: Set<string>,
  ): TrainingStoreProgress['users'][number] {
    const { positionCodes } = resolveTrainingPositionCodes(
      user.jobRole,
      positions,
      mappings,
    );
    const requiredMaterials = materials.filter((material) =>
      material.positionIds.some((code) => positionCodes.includes(code)),
    );
    const requiredMaterialIds = new Set(
      requiredMaterials.map((material) => material.id),
    );
    const relevantProgressRows = progressRows.filter(
      (progress) =>
        progress.userId === user.id &&
        requiredMaterialIds.has(progress.materialId),
    );
    const completedIds = new Set(
      relevantProgressRows
        .filter((progress) => {
          if (progress.status !== 'completed') {
            return false;
          }

          if (!quizMaterialIds.has(progress.materialId)) {
            return true;
          }

          return passedQuizMaterialKeys.has(
            buildUserMaterialKey(user.id, progress.materialId),
          );
        })
        .map((progress) => progress.materialId),
    );
    const requiredCompleted = completedIds.size;

    return {
      userId: user.id,
      name: user.name,
      email: user.email,
      jobRole: user.jobRole,
      restaurant: user.restaurant,
      requiredTotal: requiredMaterials.length,
      requiredCompleted,
      completionPercent: calculateCompletionPercent(
        requiredMaterials.length,
        requiredCompleted,
      ),
      lastOpenedAt: getLatestIsoDate(
        relevantProgressRows.map((progress) => progress.lastOpenedAt),
      ),
    };
  }

  private getRolesResolvingToEmpty(
    positions: TrainingPositionRow[],
    mappings: TrainingJobRolePositionRow[],
    materials: {
      positionId: string;
      positions?: { positionId: string }[];
      isRequired: boolean;
    }[],
  ): string[] {
    return TRAINING_JOB_ROLE_VALUES.filter((role) => {
      const result = resolveTrainingPositionCodes(role, positions, mappings);

      return !materials.some(
        (material) =>
          material.isRequired &&
          getMaterialPositionIds(material).some((code) =>
            result.positionCodes.includes(code),
          ),
      );
    });
  }
}
