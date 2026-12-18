import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { JOB_ROLE_VALUES } from '../auth/job-roles';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateTrainingPositionDto } from './dto/create-training-position.dto';
import type { UpdateTrainingPositionDto } from './dto/update-training-position.dto';
import type {
  TrainingJobRolePositionItem,
  TrainingPositionItem,
} from './training.types';
import { ALL_POSITION_CODE } from './training-position-resolver';
import type { TrainingJobRolePositionRow } from './training-position-resolver';

const STORE_MANAGER_PARTNER_POSITION_CODE = 'STORE_MANAGER_PARTNER';

export type TrainingPositionRow = {
  code: string;
  nameZh: string;
  nameEn: string;
  nameFr: string;
  parentCode: string | null;
  isActive: boolean;
  sortOrder: number;
};

export const TRAINING_JOB_ROLE_VALUES = [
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

@Injectable()
export class TrainingPositionService {
  constructor(private readonly prismaService: PrismaService) {}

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

  ensureKnownJobRole(jobRole: string): void {
    if (!TRAINING_JOB_ROLE_VALUE_SET.has(jobRole)) {
      throw new BadRequestException('INVALID_JOB_ROLE');
    }
  }

  async ensurePositionCodeIsAvailable(code: string): Promise<void> {
    const existing = await this.prismaService.trainingPosition.findUnique({
      where: { code },
      select: { code: true },
    });

    if (existing) {
      throw new ConflictException('TRAINING_POSITION_CODE_EXISTS');
    }
  }

  async ensureParentPosition(parentCode: string): Promise<void> {
    const parent = await this.prismaService.trainingPosition.findUnique({
      where: { code: parentCode },
    });

    if (!parent || !parent.isActive || parent.parentCode !== null) {
      throw new BadRequestException('INVALID_TRAINING_POSITION_PARENT');
    }
  }

  async ensureValidParentChange(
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

  async getDescendantCodes(code: string): Promise<Set<string>> {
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

  async ensureActiveMaterialPositions(codes: string[]): Promise<void> {
    for (const code of codes) {
      await this.ensureActiveMaterialPosition(code);
    }
  }

  async ensureActiveMaterialPosition(code: string): Promise<void> {
    const position = await this.prismaService.trainingPosition.findUnique({
      where: { code },
      select: { isActive: true },
    });

    if (!position || !position.isActive) {
      throw new BadRequestException('TRAINING_POSITION_NOT_FOUND');
    }
  }

  async getPositionRow(code: string): Promise<TrainingPositionRow> {
    const row = await this.prismaService.trainingPosition.findUnique({
      where: { code },
    });

    if (!row) {
      throw new NotFoundException('TRAINING_POSITION_NOT_FOUND');
    }

    return row;
  }

  async listActivePositionRows(): Promise<TrainingPositionRow[]> {
    return this.prismaService.trainingPosition.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
    });
  }

  async listJobRolePositionRows(): Promise<TrainingJobRolePositionRow[]> {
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
}
