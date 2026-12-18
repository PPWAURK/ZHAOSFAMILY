import { Prisma } from '@prisma/client';
import { NotFoundException } from '@nestjs/common';
import {
  resolveTrainingPositionCodes,
  type TrainingJobRolePositionRow,
  type TrainingPositionResolverPositionRow,
} from './training-position-resolver';
import { TrainingService } from './training.service';
import { TrainingPositionService } from './training-position.service';

describe('TrainingService', () => {
  function createService() {
    const userRole = {
      create: jest.fn(),
      deleteMany: jest.fn(),
    };
    const prismaService = {
      trainingMaterial: {
        create: jest.fn(),
        update: jest.fn(),
        findUnique: jest.fn(),
        delete: jest.fn(),
        findMany: jest.fn(),
      },
      trainingMaterialPosition: {
        count: jest.fn(),
      },
      trainingMaterialProgress: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        upsert: jest.fn(),
      },
      trainingPosition: {
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
      },
      trainingJobRolePosition: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        upsert: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
      },
      trainingQuiz: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
      },
      trainingQuizAttempt: {
        findMany: jest.fn(),
      },
      user: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
      },
      legacyUserManagedRestaurant: {
        findMany: jest.fn(),
      },
      role: {
        findMany: jest.fn(),
      },
      userRole,
      $transaction: jest.fn(),
    };
    prismaService.$transaction.mockImplementation(
      (
        callback: (tx: {
          userRole: typeof userRole;
          trainingMaterialProgress: typeof prismaService.trainingMaterialProgress;
        }) => unknown,
      ) =>
        Promise.resolve(
          callback({
            userRole,
            trainingMaterialProgress: prismaService.trainingMaterialProgress,
          }),
        ),
    );
    prismaService.trainingJobRolePosition.findMany.mockResolvedValue(
      TRAINING_JOB_ROLE_POSITIONS,
    );
    prismaService.trainingJobRolePosition.count.mockResolvedValue(0);
    // No quiz gating by default — quiz-specific behavior is covered in
    // training-quiz.service.spec.ts; these plan/progress tests predate quizzes.
    prismaService.trainingQuiz.findUnique.mockResolvedValue(null);
    prismaService.trainingQuiz.findMany.mockResolvedValue([]);
    prismaService.trainingQuizAttempt.findMany.mockResolvedValue([]);
    const mediaService = {
      deleteFile: jest.fn(),
    };
    const badgeService = {
      evaluateForMaterial: jest.fn().mockResolvedValue([]),
    };
    const notificationsService = {
      sendToUsers: jest.fn().mockResolvedValue(undefined),
      registerToken: jest.fn(),
      unregisterToken: jest.fn(),
    };

    const positionService = new TrainingPositionService(prismaService as never);

    return {
      prismaService,
      mediaService,
      badgeService,
      notificationsService,
      positionService,
      service: new TrainingService(
        prismaService as never,
        mediaService as never,
        badgeService as never,
        notificationsService as never,
        positionService,
      ),
    };
  }

  const TRAINING_JOB_ROLE_POSITIONS: TrainingJobRolePositionRow[] = [
    {
      jobRole: 'holding',
      positionCode: 'HOLDING',
      includeDescendants: false,
      grantsAllPositions: true,
    },
    {
      jobRole: 'regional-manager',
      positionCode: 'RM',
      includeDescendants: false,
      grantsAllPositions: true,
    },
    {
      jobRole: 'store-manager',
      positionCode: 'SM',
      includeDescendants: false,
      grantsAllPositions: true,
    },
    {
      jobRole: 'front-manager',
      positionCode: 'FRONT_MANAGER',
      includeDescendants: false,
      grantsAllPositions: false,
    },
    {
      jobRole: 'back-manager',
      positionCode: 'BOH',
      includeDescendants: true,
      grantsAllPositions: false,
    },
    {
      jobRole: 'front-assistant',
      positionCode: 'FRONT_ASSISTANT',
      includeDescendants: false,
      grantsAllPositions: false,
    },
    {
      jobRole: 'back-assistant',
      positionCode: 'BOH',
      includeDescendants: true,
      grantsAllPositions: false,
    },
    {
      jobRole: 'front-of-house',
      positionCode: 'FOH',
      includeDescendants: false,
      grantsAllPositions: false,
    },
    {
      jobRole: 'back-of-house',
      positionCode: 'BOH',
      includeDescendants: true,
      grantsAllPositions: false,
    },
    {
      jobRole: 'front-host',
      positionCode: 'FRONT_HOST',
      includeDescendants: false,
      grantsAllPositions: false,
    },
    {
      jobRole: 'back-rice',
      positionCode: 'BACK_RICE',
      includeDescendants: false,
      grantsAllPositions: false,
    },
  ];

  const service = createService().service;

  describe('training position resolver', () => {
    const positions: TrainingPositionResolverPositionRow[] = [
      { code: 'ALL', parentCode: null },
      { code: 'FOH', parentCode: null },
      { code: 'FRONT_HOST', parentCode: 'FOH' },
      { code: 'FRONT_CASHIER', parentCode: 'FOH' },
      { code: 'FRONT_MANAGER', parentCode: 'FOH' },
      { code: 'FRONT_ASSISTANT', parentCode: 'FOH' },
      { code: 'BOH', parentCode: null },
      { code: 'BACK_RICE', parentCode: 'BOH' },
      { code: 'PREP', parentCode: 'BOH' },
      { code: 'SM', parentCode: null },
    ];

    it("keeps leaf positions out of their managers' training materials", () => {
      const result = resolveTrainingPositionCodes(
        'front-host',
        positions,
        TRAINING_JOB_ROLE_POSITIONS,
      );

      expect(result).toEqual({
        positionCodes: ['FRONT_HOST', 'FOH', 'ALL'],
        warnings: [],
      });
    });

    it('does not include parent materials for a branch role', () => {
      const result = resolveTrainingPositionCodes(
        'front-manager',
        positions,
        TRAINING_JOB_ROLE_POSITIONS,
      );

      expect(result.positionCodes).toEqual(['FRONT_MANAGER', 'FOH', 'ALL']);
    });

    it('keeps generic front-of-house users within shared front materials', () => {
      const result = resolveTrainingPositionCodes(
        'front-of-house',
        positions,
        TRAINING_JOB_ROLE_POSITIONS,
      );

      expect(result).toEqual({
        positionCodes: ['FOH', 'ALL'],
        warnings: [],
      });
    });

    it('resolves a custom training position without inheriting its parent materials', () => {
      const result = resolveTrainingPositionCodes(
        'PREP',
        positions,
        TRAINING_JOB_ROLE_POSITIONS,
      );

      expect(result).toEqual({
        positionCodes: ['PREP', 'BOH', 'ALL'],
        warnings: [],
      });
    });

    it('includes every active position for all-position roles', () => {
      const result = resolveTrainingPositionCodes(
        'store-manager',
        positions,
        TRAINING_JOB_ROLE_POSITIONS,
      );

      expect(result.positionCodes).toEqual([
        'ALL',
        'FOH',
        'FRONT_HOST',
        'FRONT_CASHIER',
        'FRONT_MANAGER',
        'FRONT_ASSISTANT',
        'BOH',
        'BACK_RICE',
        'PREP',
        'SM',
      ]);
    });

    it('deduplicates multiple roles while preserving role order', () => {
      const result = resolveTrainingPositionCodes(
        'front-host,back-rice',
        positions,
        TRAINING_JOB_ROLE_POSITIONS,
      );

      expect(result.positionCodes).toEqual([
        'FRONT_HOST',
        'FOH',
        'BACK_RICE',
        'BOH',
        'ALL',
      ]);
    });

    it('falls back to all-position only when a role is unmapped', () => {
      const result = resolveTrainingPositionCodes(
        'unknown-role',
        positions,
        TRAINING_JOB_ROLE_POSITIONS,
      );

      expect(result).toEqual({
        positionCodes: ['ALL'],
        warnings: [
          {
            jobRole: 'unknown-role',
            reason: 'JOB_ROLE_MAPPING_NOT_FOUND',
          },
        ],
      });
    });
  });

  it('returns all training courses ordered by catalog priority', () => {
    const result = service.listCourses({});

    expect(result).toHaveLength(9);
    expect(result[0]).toMatchObject({
      id: 'm-safety-1',
      section: 'required',
      status: 'in_progress',
    });
  });

  it('filters training courses by section and status', () => {
    const result = service.listCourses({
      section: 'required',
      status: 'not_started',
    });

    expect(result.map((course) => course.id)).toEqual([
      'm-pos-1',
      'm-quiz-1',
      'm-fire-1',
    ]);
  });

  it('returns one training course by id', () => {
    const result = service.getCourse('m-greet-sop');

    expect(result).toMatchObject({
      id: 'm-greet-sop',
      titleCn: '客人迎接 SOP',
      progressPercent: 100,
    });
  });

  it('throws when the training course does not exist', () => {
    expect(() => service.getCourse('missing-course')).toThrow(
      NotFoundException,
    );
  });

  it('lists only active training positions as a tree', async () => {
    const { prismaService, positionService } = createService();
    prismaService.trainingPosition.findMany.mockResolvedValue([
      {
        code: 'FOH',
        nameZh: '前厅',
        nameEn: 'Front of House',
        nameFr: 'Salle',
        parentCode: null,
        isActive: true,
        sortOrder: 10,
      },
      {
        code: 'FOH_WAITER',
        nameZh: '服务员',
        nameEn: 'Waiter',
        nameFr: 'Serveur',
        parentCode: 'FOH',
        isActive: true,
        sortOrder: 11,
      },
    ]);

    await expect(positionService.listPositions()).resolves.toEqual([
      {
        code: 'FOH',
        name: { zh: '前厅', en: 'Front of House', fr: 'Salle' },
        parentCode: null,
        isActive: true,
        sortOrder: 10,
        children: [
          {
            code: 'FOH_WAITER',
            name: { zh: '服务员', en: 'Waiter', fr: 'Serveur' },
            parentCode: 'FOH',
            isActive: true,
            sortOrder: 11,
            children: [],
          },
        ],
      },
    ]);
    expect(prismaService.trainingPosition.findMany).toHaveBeenCalledWith({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
    });
  });

  it('rejects duplicate training position codes', async () => {
    const { prismaService, positionService } = createService();
    prismaService.trainingPosition.findUnique.mockResolvedValue({
      code: 'FOH_WAITER',
    });

    await expect(
      positionService.createPosition({
        code: 'FOH_WAITER',
        nameZh: '服务员',
        nameEn: 'Waiter',
        nameFr: 'Serveur',
        parentCode: 'FOH',
        sortOrder: 11,
      }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('rejects materials assigned to inactive positions', async () => {
    const { service, prismaService } = createService();
    prismaService.trainingPosition.findUnique.mockResolvedValue({
      isActive: false,
    });

    await expect(
      service.createMaterial({
        positionId: 'FOH_WAITER',
        type: 'VIDEO',
        isRequired: true,
        title: 'Greeting',
        description: '',
        originalName: 'greeting.mp4',
        mimeType: 'video/mp4',
        sizeBytes: 120,
        bucket: 'company-private-files',
        objectKey: 'training/FOH/VIDEO/greeting.mp4',
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(prismaService.trainingMaterial.create).not.toHaveBeenCalled();
  });

  it('stores every selected position and uses the first as the primary one', async () => {
    const { service, prismaService } = createService();
    prismaService.trainingPosition.findUnique.mockResolvedValue({
      isActive: true,
    });
    prismaService.trainingMaterial.create.mockResolvedValue({
      ...buildMaterialRow({ id: 7, positionId: 'FOH', isRequired: false }),
      positions: [{ positionId: 'FOH' }, { positionId: 'BOH' }],
    });

    const result = await service.createMaterial({
      positionIds: ['FOH', 'BOH', 'FOH'],
      type: 'VIDEO',
      notifyUsers: false,
      title: 'Greeting',
      originalName: 'greeting.mp4',
      mimeType: 'video/mp4',
      sizeBytes: 120,
      bucket: 'company-private-files',
      objectKey: 'training/FOH/VIDEO/greeting.mp4',
    });

    expect(prismaService.trainingMaterial.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: matchObject({
          positionId: 'FOH',
          positions: {
            create: [{ positionId: 'FOH' }, { positionId: 'BOH' }],
          },
        }),
      }),
    );
    expect(result.positionIds).toEqual(['FOH', 'BOH']);
  });

  it('still accepts the legacy single positionId on create', async () => {
    const { service, prismaService } = createService();
    prismaService.trainingPosition.findUnique.mockResolvedValue({
      isActive: true,
    });
    prismaService.trainingMaterial.create.mockResolvedValue(
      buildMaterialRow({ id: 8, positionId: 'FOH', isRequired: false }),
    );

    const result = await service.createMaterial({
      positionId: 'FOH',
      type: 'VIDEO',
      notifyUsers: false,
      title: 'Greeting',
      originalName: 'greeting.mp4',
      mimeType: 'video/mp4',
      sizeBytes: 120,
      bucket: 'company-private-files',
      objectKey: 'training/FOH/VIDEO/greeting.mp4',
    });

    expect(prismaService.trainingMaterial.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: matchObject({
          positions: { create: [{ positionId: 'FOH' }] },
        }),
      }),
    );
    expect(result.positionIds).toEqual(['FOH']);
  });

  it('rejects creating a material without any position', async () => {
    const { service, prismaService } = createService();

    await expect(
      service.createMaterial({
        positionIds: [],
        type: 'VIDEO',
        title: 'Greeting',
        originalName: 'greeting.mp4',
        mimeType: 'video/mp4',
        sizeBytes: 120,
        bucket: 'company-private-files',
        objectKey: 'training/FOH/VIDEO/greeting.mp4',
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(prismaService.trainingMaterial.create).not.toHaveBeenCalled();
  });

  it('rejects the whole material when any selected position is inactive', async () => {
    const { service, prismaService } = createService();
    prismaService.trainingPosition.findUnique
      .mockResolvedValueOnce({ isActive: true })
      .mockResolvedValueOnce({ isActive: false });

    await expect(
      service.createMaterial({
        positionIds: ['FOH', 'OLD_POSITION'],
        type: 'VIDEO',
        title: 'Greeting',
        originalName: 'greeting.mp4',
        mimeType: 'video/mp4',
        sizeBytes: 120,
        bucket: 'company-private-files',
        objectKey: 'training/FOH/VIDEO/greeting.mp4',
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(prismaService.trainingMaterial.create).not.toHaveBeenCalled();
  });

  it('replaces the position set when updating positionIds', async () => {
    const { service, prismaService } = createService();
    prismaService.trainingMaterial.findUnique.mockResolvedValue(
      buildMaterialRow({ id: 9, positionId: 'FOH', isRequired: false }),
    );
    prismaService.trainingPosition.findUnique.mockResolvedValue({
      isActive: true,
    });
    prismaService.trainingMaterial.update.mockResolvedValue({
      ...buildMaterialRow({ id: 9, positionId: 'BOH', isRequired: false }),
      positions: [{ positionId: 'BOH' }, { positionId: 'CASH' }],
    });

    const result = await service.updateMaterial(9, {
      positionIds: ['BOH', 'CASH'],
    });

    expect(prismaService.trainingMaterial.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: matchObject({
          positionId: 'BOH',
          positions: {
            deleteMany: {},
            create: [{ positionId: 'BOH' }, { positionId: 'CASH' }],
          },
        }),
      }),
    );
    expect(result.positionIds).toEqual(['BOH', 'CASH']);
  });

  it('rejects printable training materials that are not PDFs', async () => {
    const { service, prismaService } = createService();

    await expect(
      service.createMaterial({
        positionId: 'FOH',
        type: 'IMAGE',
        isPrintable: true,
        title: 'Greeting guide',
        description: '',
        originalName: 'greeting.png',
        mimeType: 'image/png',
        sizeBytes: 120,
        bucket: 'company-private-files',
        objectKey: 'training/FOH/IMAGE/greeting.png',
      }),
    ).rejects.toMatchObject({ status: 400 });

    expect(prismaService.trainingMaterial.create).not.toHaveBeenCalled();
  });

  it('stores printable permission for PDF materials', async () => {
    const { service, prismaService } = createService();
    prismaService.trainingPosition.findUnique.mockResolvedValue({
      isActive: true,
    });
    prismaService.trainingPosition.findMany.mockResolvedValue([]);
    prismaService.user.findMany.mockResolvedValue([]);
    prismaService.trainingMaterial.create.mockResolvedValue({
      id: 42,
      positionId: 'FOH',
      type: 'PDF',
      isRequired: false,
      isPrintable: true,
      title: 'Opening guide',
      description: null,
      originalName: 'opening.pdf',
      mimeType: 'application/pdf',
      sizeBytes: BigInt(120),
      bucket: 'company-private-files',
      objectKey: 'training/FOH/PDF/opening.pdf',
      createdAt: new Date('2026-06-18T08:00:00.000Z'),
      updatedAt: new Date('2026-06-18T08:00:00.000Z'),
    });

    await expect(
      service.createMaterial({
        positionId: 'FOH',
        type: 'PDF',
        isPrintable: true,
        title: 'Opening guide',
        description: '',
        originalName: 'opening.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 120,
        bucket: 'company-private-files',
        objectKey: 'training/FOH/PDF/opening.pdf',
      }),
    ).resolves.toMatchObject({ isPrintable: true });
    const createCalls = prismaService.trainingMaterial.create.mock
      .calls as unknown as unknown[][];
    const createArgs = createCalls[0]?.[0];
    expect(readIsPrintableFromCreateArgs(createArgs)).toBe(true);
  });

  it('rejects enabling printing for an existing non-PDF material', async () => {
    const { service, prismaService } = createService();
    prismaService.trainingMaterial.findUnique.mockResolvedValue({
      id: 12,
      positionId: 'FOH',
      type: 'IMAGE',
      isRequired: false,
      isPrintable: false,
      title: 'Greeting guide',
      description: null,
      originalName: 'greeting.png',
      mimeType: 'image/png',
      sizeBytes: BigInt(120),
      bucket: 'company-private-files',
      objectKey: 'training/FOH/IMAGE/greeting.png',
      createdAt: new Date('2026-06-18T08:00:00.000Z'),
      updatedAt: new Date('2026-06-18T08:00:00.000Z'),
    });

    await expect(
      service.updateMaterial(12, { isPrintable: true }),
    ).rejects.toMatchObject({ status: 400 });

    expect(prismaService.trainingMaterial.update).not.toHaveBeenCalled();
  });

  it('skips the push notification when notifyUsers is false', async () => {
    const { service, prismaService, notificationsService } = createService();
    prismaService.trainingPosition.findUnique.mockResolvedValue({
      isActive: true,
    });
    prismaService.trainingMaterial.create.mockResolvedValue({
      id: 43,
      positionId: 'FOH',
      type: 'VIDEO',
      isRequired: false,
      isPrintable: false,
      title: 'Greeting',
      description: null,
      originalName: 'greeting.mp4',
      mimeType: 'video/mp4',
      sizeBytes: BigInt(120),
      bucket: 'company-private-files',
      objectKey: 'training/FOH/VIDEO/greeting.mp4',
      createdAt: new Date('2026-06-18T08:00:00.000Z'),
      updatedAt: new Date('2026-06-18T08:00:00.000Z'),
    });

    await service.createMaterial({
      positionId: 'FOH',
      type: 'VIDEO',
      notifyUsers: false,
      title: 'Greeting',
      description: '',
      originalName: 'greeting.mp4',
      mimeType: 'video/mp4',
      sizeBytes: 120,
      bucket: 'company-private-files',
      objectKey: 'training/FOH/VIDEO/greeting.mp4',
    });

    expect(prismaService.user.findMany).not.toHaveBeenCalled();
    expect(notificationsService.sendToUsers).not.toHaveBeenCalled();
  });

  it('pushes a new material to matching users grouped by language', async () => {
    const { service, prismaService, notificationsService } = createService();
    prismaService.trainingPosition.findUnique.mockResolvedValue({
      isActive: true,
    });
    prismaService.trainingPosition.findMany.mockResolvedValue([
      { code: 'FOH', parentCode: null },
      { code: 'HOLDING', parentCode: null },
    ]);
    prismaService.user.findMany.mockResolvedValue([
      { id: 1, jobRole: 'holding', preferredLanguage: 'fr' },
      { id: 2, jobRole: 'front-of-house', preferredLanguage: 'zh' },
      { id: 3, jobRole: 'back-of-house', preferredLanguage: 'en' },
    ]);
    prismaService.trainingMaterial.create.mockResolvedValue({
      id: 42,
      positionId: 'FOH',
      type: 'VIDEO',
      isRequired: true,
      isPrintable: false,
      title: 'Greeting',
      description: null,
      originalName: 'greeting.mp4',
      mimeType: 'video/mp4',
      sizeBytes: BigInt(120),
      bucket: 'company-private-files',
      objectKey: 'training/FOH/VIDEO/greeting.mp4',
      createdAt: new Date('2026-06-18T08:00:00.000Z'),
      updatedAt: new Date('2026-06-18T08:00:00.000Z'),
    });

    await service.createMaterial({
      positionId: 'FOH',
      type: 'VIDEO',
      isRequired: true,
      title: 'Greeting',
      description: '',
      originalName: 'greeting.mp4',
      mimeType: 'video/mp4',
      sizeBytes: 120,
      bucket: 'company-private-files',
      objectKey: 'training/FOH/VIDEO/greeting.mp4',
    });

    const createCalls = prismaService.trainingMaterial.create.mock
      .calls as unknown as unknown[][];
    const createArgs = createCalls[0]?.[0];
    expect(readIsPrintableFromCreateArgs(createArgs)).toBe(false);

    // holding (fr) + front-of-house (zh) cover FOH; back-of-house (en) does not.
    expect(notificationsService.sendToUsers).toHaveBeenCalledTimes(2);
    expect(notificationsService.sendToUsers).toHaveBeenCalledWith(
      [1],
      expect.objectContaining({
        data: { type: 'training-material', materialId: '42' },
      }),
    );
    expect(notificationsService.sendToUsers).toHaveBeenCalledWith(
      [2],
      expect.objectContaining({ title: '新学习内容来啦' }),
    );
  });

  it('deletes the training material object and database row', async () => {
    const { service, prismaService, mediaService } = createService();
    const row = {
      id: 12,
      positionId: 'FOH',
      type: 'VIDEO',
      isRequired: true,
      isPrintable: false,
      title: 'Greeting SOP',
      description: null,
      originalName: 'greeting.mp4',
      mimeType: 'video/mp4',
      sizeBytes: BigInt(120),
      bucket: 'company-private-files',
      objectKey: 'training/FOH/VIDEO/greeting.mp4',
      createdAt: new Date('2026-04-27T08:00:00.000Z'),
      updatedAt: new Date('2026-04-27T08:00:00.000Z'),
    };

    prismaService.trainingMaterial.findUnique.mockResolvedValue(row);
    prismaService.trainingMaterial.delete.mockResolvedValue(row);
    mediaService.deleteFile.mockResolvedValue(undefined);

    await expect(service.deleteMaterial(12)).resolves.toEqual({
      message: 'TRAINING_MATERIAL_DELETED',
    });
    expect(mediaService.deleteFile).toHaveBeenCalledWith(row.objectKey);
    expect(prismaService.trainingMaterial.delete).toHaveBeenCalledWith({
      where: { id: 12 },
    });
  });

  it('throws when deleting a missing training material', async () => {
    const { service, prismaService, mediaService } = createService();
    prismaService.trainingMaterial.findUnique.mockResolvedValue(null);

    await expect(service.deleteMaterial(404)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(mediaService.deleteFile).not.toHaveBeenCalled();
  });

  it('deletes an unused custom training position', async () => {
    const { prismaService, positionService } = createService();
    const row = {
      code: 'CUSTOM_BARISTA',
      nameZh: '咖啡师',
      nameEn: 'Barista',
      nameFr: 'Barista',
      parentCode: 'FOH',
      isActive: true,
      sortOrder: 90,
    };

    prismaService.trainingPosition.findUnique.mockResolvedValue(row);
    prismaService.trainingPosition.count.mockResolvedValue(0);
    prismaService.trainingMaterialPosition.count.mockResolvedValue(0);
    prismaService.trainingPosition.delete.mockResolvedValue(row);

    await expect(
      positionService.deletePosition('CUSTOM_BARISTA'),
    ).resolves.toEqual({
      message: 'TRAINING_POSITION_DELETED',
    });
    expect(prismaService.trainingPosition.delete).toHaveBeenCalledWith({
      where: { code: 'CUSTOM_BARISTA' },
    });
  });

  it('protects the store manager partner system position from deletion', async () => {
    const { prismaService, positionService } = createService();
    prismaService.trainingPosition.findUnique.mockResolvedValue({
      code: 'STORE_MANAGER_PARTNER',
      nameZh: '店长合伙人',
      nameEn: 'Store Manager Partner',
      nameFr: 'Associé gérant de magasin',
      parentCode: null,
      isActive: true,
      sortOrder: 45,
    });

    await expect(
      positionService.deletePosition('STORE_MANAGER_PARTNER'),
    ).rejects.toThrow('TRAINING_SYSTEM_POSITION_CANNOT_DELETE');
    expect(prismaService.trainingPosition.delete).not.toHaveBeenCalled();
  });

  it('rejects deleting a training position with materials', async () => {
    const { prismaService, positionService } = createService();
    prismaService.trainingPosition.findUnique.mockResolvedValue({
      code: 'CUSTOM_BARISTA',
      nameZh: '咖啡师',
      nameEn: 'Barista',
      nameFr: 'Barista',
      parentCode: 'FOH',
      isActive: true,
      sortOrder: 90,
    });
    prismaService.trainingPosition.count.mockResolvedValue(0);
    prismaService.trainingMaterialPosition.count.mockResolvedValue(1);

    await expect(
      positionService.deletePosition('CUSTOM_BARISTA'),
    ).rejects.toMatchObject({
      status: 400,
    });
    expect(prismaService.trainingPosition.delete).not.toHaveBeenCalled();
  });

  it('rejects deleting a training position used by job role mappings', async () => {
    const { prismaService, positionService } = createService();
    prismaService.trainingPosition.findUnique.mockResolvedValue({
      code: 'CUSTOM_BARISTA',
      nameZh: '咖啡师',
      nameEn: 'Barista',
      nameFr: 'Barista',
      parentCode: 'FOH',
      isActive: true,
      sortOrder: 90,
    });
    prismaService.trainingPosition.count.mockResolvedValue(0);
    prismaService.trainingMaterialPosition.count.mockResolvedValue(0);
    prismaService.trainingJobRolePosition.count.mockResolvedValue(1);

    await expect(
      positionService.deletePosition('CUSTOM_BARISTA'),
    ).rejects.toMatchObject({
      status: 400,
    });
    expect(prismaService.trainingPosition.delete).not.toHaveBeenCalled();
  });

  it('marks a training material as completed for a user', async () => {
    const { service, prismaService } = createService();
    const materialRow = {
      id: 12,
      positionId: 'FOH',
      type: 'VIDEO',
      isRequired: true,
      isPrintable: false,
      title: 'Greeting SOP',
      description: null,
      originalName: 'greeting.mp4',
      mimeType: 'video/mp4',
      sizeBytes: BigInt(120),
      bucket: 'company-private-files',
      objectKey: 'training/FOH/VIDEO/greeting.mp4',
      createdAt: new Date('2026-04-27T08:00:00.000Z'),
      updatedAt: new Date('2026-04-27T08:00:00.000Z'),
    };
    const progressRow = {
      materialId: 12,
      status: 'completed',
      progressPct: 100,
      lastOpenedAt: new Date('2026-05-05T08:00:00.000Z'),
      completedAt: new Date('2026-05-05T08:00:00.000Z'),
    };

    prismaService.trainingMaterial.findUnique.mockResolvedValue(materialRow);
    prismaService.trainingMaterialProgress.upsert.mockResolvedValue(
      progressRow,
    );

    await expect(
      service.updateProgress(7, 12, {
        status: 'completed',
        progressPct: 100,
      }),
    ).resolves.toEqual({
      materialId: 12,
      status: 'completed',
      progressPct: 100,
      lastOpenedAt: '2026-05-05T08:00:00.000Z',
      completedAt: '2026-05-05T08:00:00.000Z',
    });
    expect(prismaService.trainingMaterialProgress.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId_materialId: {
            userId: 7,
            materialId: 12,
          },
        },
      }),
    );
  });

  it('retries when two concurrent progress updates collide on the unique key', async () => {
    const { service, prismaService } = createService();
    const progressRow = {
      materialId: 12,
      status: 'in_progress',
      progressPct: 40,
      lastOpenedAt: new Date('2026-05-05T08:00:00.000Z'),
      completedAt: null,
    };

    prismaService.trainingMaterial.findUnique.mockResolvedValue({
      id: 12,
      positionId: 'FOH',
      type: 'VIDEO',
      isRequired: true,
      isPrintable: false,
      title: 'Greeting SOP',
      description: null,
      originalName: 'greeting.mp4',
      mimeType: 'video/mp4',
      sizeBytes: BigInt(120),
      bucket: 'company-private-files',
      objectKey: 'training/FOH/VIDEO/greeting.mp4',
      createdAt: new Date('2026-04-27T08:00:00.000Z'),
      updatedAt: new Date('2026-04-27T08:00:00.000Z'),
    });
    // ZHAO-BACKEND-4: the other request inserted the row first (P2002).
    prismaService.trainingMaterialProgress.upsert
      .mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('unique constraint', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      )
      .mockResolvedValueOnce(progressRow);

    await expect(
      service.updateProgress(7, 12, { status: 'in_progress', progressPct: 40 }),
    ).resolves.toMatchObject({ materialId: 12, progressPct: 40 });
    expect(prismaService.trainingMaterialProgress.upsert).toHaveBeenCalledTimes(
      2,
    );
  });

  it('does not regress completed progress when the material is opened again', async () => {
    const { service, prismaService } = createService();
    const completedAt = new Date('2026-05-05T08:00:00.000Z');
    const materialRow = {
      id: 12,
      positionId: 'FOH',
      type: 'VIDEO',
      isRequired: true,
      isPrintable: false,
      title: 'Greeting SOP',
      description: null,
      originalName: 'greeting.mp4',
      mimeType: 'video/mp4',
      sizeBytes: BigInt(120),
      bucket: 'company-private-files',
      objectKey: 'training/FOH/VIDEO/greeting.mp4',
      createdAt: new Date('2026-04-27T08:00:00.000Z'),
      updatedAt: new Date('2026-04-27T08:00:00.000Z'),
    };
    const progressRow = {
      materialId: 12,
      status: 'completed',
      progressPct: 100,
      lastOpenedAt: new Date('2026-05-05T09:00:00.000Z'),
      completedAt,
    };

    prismaService.trainingMaterial.findUnique.mockResolvedValue(materialRow);
    prismaService.trainingMaterialProgress.findUnique.mockResolvedValue({
      status: 'completed',
      completedAt,
    });
    prismaService.trainingMaterialProgress.upsert.mockResolvedValue(
      progressRow,
    );

    await expect(
      service.updateProgress(7, 12, {
        status: 'in_progress',
        progressPct: 10,
      }),
    ).resolves.toMatchObject({
      materialId: 12,
      status: 'completed',
      progressPct: 100,
      completedAt: '2026-05-05T08:00:00.000Z',
    });
    expect(
      prismaService.trainingMaterialProgress.findUnique,
    ).toHaveBeenCalledWith({
      where: {
        userId_materialId: {
          userId: 7,
          materialId: 12,
        },
      },
      select: {
        status: true,
        completedAt: true,
      },
    });
    expect(prismaService.trainingMaterialProgress.upsert).toHaveBeenCalled();
  });

  it('builds a personal training plan from the user position and all-position materials', async () => {
    const { service, prismaService } = createService();

    prismaService.trainingPosition.findMany.mockResolvedValue([
      {
        code: 'ALL',
        nameZh: '全岗通用',
        nameEn: 'All',
        nameFr: 'Tous',
        parentCode: null,
        isActive: true,
        sortOrder: 0,
      },
      {
        code: 'FOH',
        nameZh: '前厅',
        nameEn: 'Front of House',
        nameFr: 'Salle',
        parentCode: null,
        isActive: true,
        sortOrder: 10,
      },
      {
        code: 'FRONT_HOST',
        nameZh: '迎宾',
        nameEn: 'Host',
        nameFr: 'Accueil',
        parentCode: 'FOH',
        isActive: true,
        sortOrder: 11,
      },
      {
        code: 'BOH',
        nameZh: '厨房',
        nameEn: 'Back of House',
        nameFr: 'Cuisine',
        parentCode: null,
        isActive: true,
        sortOrder: 20,
      },
    ]);
    prismaService.trainingMaterial.findMany.mockResolvedValue([
      buildMaterialRow({ id: 1, positionId: 'FOH', isRequired: true }),
      buildMaterialRow({ id: 2, positionId: 'ALL', isRequired: true }),
      buildMaterialRow({ id: 3, positionId: 'FRONT_HOST', isRequired: false }),
    ]);
    prismaService.trainingMaterialProgress.findMany.mockResolvedValue([
      {
        materialId: 1,
        status: 'completed',
        progressPct: 100,
        lastOpenedAt: new Date('2026-05-05T08:00:00.000Z'),
        completedAt: new Date('2026-05-05T08:00:00.000Z'),
      },
    ]);

    await expect(
      service.getMyPlan({ id: 7, jobRole: 'front-host' }),
    ).resolves.toMatchObject({
      positionCodes: ['FRONT_HOST', 'FOH', 'ALL'],
      summary: {
        requiredTotal: 2,
        requiredCompleted: 1,
        completionPercent: 50,
      },
      required: [
        { id: 1, progress: { status: 'completed', progressPct: 100 } },
        { id: 2, progress: { status: 'not_started', progressPct: 0 } },
      ],
      optional: [{ id: 3 }],
    });
    expect(prismaService.trainingMaterial.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          positions: {
            some: { positionId: { in: ['FRONT_HOST', 'FOH', 'ALL'] } },
          },
        },
      }),
    );
  });

  it('does not count quiz-gated materials as completed until the quiz is passed', async () => {
    const { service, prismaService } = createService();

    prismaService.trainingPosition.findMany.mockResolvedValue([
      {
        code: 'ALL',
        nameZh: '全岗通用',
        nameEn: 'All',
        nameFr: 'Tous',
        parentCode: null,
        isActive: true,
        sortOrder: 0,
      },
      {
        code: 'FOH',
        nameZh: '前厅',
        nameEn: 'Front of House',
        nameFr: 'Salle',
        parentCode: null,
        isActive: true,
        sortOrder: 10,
      },
    ]);
    prismaService.trainingMaterial.findMany.mockResolvedValue([
      buildMaterialRow({ id: 1, positionId: 'FOH', isRequired: true }),
    ]);
    prismaService.trainingMaterialProgress.findMany.mockResolvedValue([
      {
        materialId: 1,
        status: 'completed',
        progressPct: 100,
        lastOpenedAt: new Date('2026-05-05T08:00:00.000Z'),
        completedAt: new Date('2026-05-05T08:00:00.000Z'),
      },
    ]);
    prismaService.trainingQuiz.findMany.mockResolvedValue([{ materialId: 1 }]);
    prismaService.trainingQuizAttempt.findMany.mockResolvedValue([]);

    await expect(
      service.getMyPlan({ id: 7, jobRole: 'front-of-house' }),
    ).resolves.toMatchObject({
      summary: {
        requiredTotal: 1,
        requiredCompleted: 0,
        completionPercent: 0,
      },
      required: [
        {
          id: 1,
          hasQuiz: true,
          progress: {
            status: 'in_progress',
            progressPct: 99,
            completedAt: null,
          },
        },
      ],
    });
  });

  it('builds holding training plans without falling back to a store position', async () => {
    const { service, prismaService } = createService();

    prismaService.trainingPosition.findMany.mockResolvedValue([
      {
        code: 'ALL',
        nameZh: '全岗通用',
        nameEn: 'All',
        nameFr: 'Tous',
        parentCode: null,
        isActive: true,
        sortOrder: 0,
      },
      {
        code: 'HOLDING',
        nameZh: '总部',
        nameEn: 'Holding',
        nameFr: 'Holding',
        parentCode: null,
        isActive: true,
        sortOrder: 60,
      },
    ]);
    prismaService.trainingMaterial.findMany.mockResolvedValue([
      buildMaterialRow({ id: 8, positionId: 'HOLDING', isRequired: true }),
      buildMaterialRow({ id: 9, positionId: 'ALL', isRequired: true }),
    ]);
    prismaService.trainingMaterialProgress.findMany.mockResolvedValue([]);

    await expect(
      service.getMyPlan({ id: 7, jobRole: 'holding' }),
    ).resolves.toMatchObject({
      positionCodes: ['ALL', 'HOLDING'],
      summary: {
        requiredTotal: 2,
        requiredCompleted: 0,
        completionPercent: 0,
      },
    });
    expect(prismaService.trainingMaterial.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          positions: { some: { positionId: { in: ['ALL', 'HOLDING'] } } },
        },
      }),
    );
  });

  it('combines multiple employee positions in the personal training plan', async () => {
    const { service, prismaService } = createService();

    prismaService.trainingPosition.findMany.mockResolvedValue([
      {
        code: 'ALL',
        nameZh: '全岗通用',
        nameEn: 'All',
        nameFr: 'Tous',
        parentCode: null,
        isActive: true,
        sortOrder: 0,
      },
      {
        code: 'FOH',
        nameZh: '前厅',
        nameEn: 'Front of House',
        nameFr: 'Salle',
        parentCode: null,
        isActive: true,
        sortOrder: 10,
      },
      {
        code: 'BOH',
        nameZh: '厨房',
        nameEn: 'Back of House',
        nameFr: 'Cuisine',
        parentCode: null,
        isActive: true,
        sortOrder: 20,
      },
    ]);
    prismaService.trainingMaterial.findMany.mockResolvedValue([
      buildMaterialRow({ id: 1, positionId: 'FOH', isRequired: true }),
      buildMaterialRow({ id: 2, positionId: 'BOH', isRequired: true }),
      buildMaterialRow({ id: 3, positionId: 'ALL', isRequired: true }),
    ]);
    prismaService.trainingMaterialProgress.findMany.mockResolvedValue([]);

    await expect(
      service.getMyPlan({
        id: 7,
        jobRole: 'front-of-house,back-of-house',
      }),
    ).resolves.toMatchObject({
      positionCodes: ['FOH', 'BOH', 'ALL'],
      summary: {
        requiredTotal: 3,
        requiredCompleted: 0,
        completionPercent: 0,
      },
    });
  });

  it('requires store managers to learn every store position', async () => {
    const { service, prismaService } = createService();

    prismaService.trainingPosition.findMany.mockResolvedValue([
      {
        code: 'ALL',
        nameZh: '全岗通用',
        nameEn: 'All',
        nameFr: 'Tous',
        parentCode: null,
        isActive: true,
        sortOrder: 0,
      },
      {
        code: 'FOH',
        nameZh: '前厅',
        nameEn: 'Front of House',
        nameFr: 'Salle',
        parentCode: null,
        isActive: true,
        sortOrder: 10,
      },
      {
        code: 'BOH',
        nameZh: '厨房',
        nameEn: 'Back of House',
        nameFr: 'Cuisine',
        parentCode: null,
        isActive: true,
        sortOrder: 20,
      },
      {
        code: 'CASH',
        nameZh: '收银',
        nameEn: 'Cashier',
        nameFr: 'Caisse',
        parentCode: null,
        isActive: true,
        sortOrder: 30,
      },
      {
        code: 'SM',
        nameZh: '店长',
        nameEn: 'Store Manager',
        nameFr: 'Responsable boutique',
        parentCode: null,
        isActive: true,
        sortOrder: 40,
      },
      {
        code: 'RM',
        nameZh: '区域经理',
        nameEn: 'Regional Manager',
        nameFr: 'Responsable régional',
        parentCode: null,
        isActive: true,
        sortOrder: 50,
      },
      {
        code: 'HOLDING',
        nameZh: '总部',
        nameEn: 'Holding',
        nameFr: 'Holding',
        parentCode: null,
        isActive: true,
        sortOrder: 60,
      },
    ]);
    prismaService.trainingMaterial.findMany.mockResolvedValue([
      buildMaterialRow({ id: 1, positionId: 'FOH', isRequired: true }),
      buildMaterialRow({ id: 2, positionId: 'BOH', isRequired: true }),
      buildMaterialRow({ id: 3, positionId: 'CASH', isRequired: true }),
      buildMaterialRow({ id: 4, positionId: 'SM', isRequired: true }),
      buildMaterialRow({ id: 5, positionId: 'RM', isRequired: true }),
      buildMaterialRow({ id: 6, positionId: 'HOLDING', isRequired: true }),
      buildMaterialRow({ id: 7, positionId: 'ALL', isRequired: true }),
    ]);
    prismaService.trainingMaterialProgress.findMany.mockResolvedValue([]);

    await expect(
      service.getMyPlan({ id: 7, jobRole: 'store-manager' }),
    ).resolves.toMatchObject({
      positionCodes: ['ALL', 'FOH', 'BOH', 'CASH', 'SM', 'RM', 'HOLDING'],
      summary: {
        requiredTotal: 7,
        requiredCompleted: 0,
        completionPercent: 0,
      },
    });
    expect(prismaService.trainingMaterial.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          positions: {
            some: {
              positionId: {
                in: ['ALL', 'FOH', 'BOH', 'CASH', 'SM', 'RM', 'HOLDING'],
              },
            },
          },
        },
      }),
    );
  });

  it('summarizes required store training progress for the viewer restaurant', async () => {
    const { service, prismaService } = createService();

    prismaService.trainingPosition.findMany.mockResolvedValue([
      {
        code: 'ALL',
        nameZh: '全岗通用',
        nameEn: 'All',
        nameFr: 'Tous',
        parentCode: null,
        isActive: true,
        sortOrder: 0,
      },
      {
        code: 'FOH',
        nameZh: '前厅',
        nameEn: 'Front of House',
        nameFr: 'Salle',
        parentCode: null,
        isActive: true,
        sortOrder: 10,
      },
      {
        code: 'BOH',
        nameZh: '厨房',
        nameEn: 'Back of House',
        nameFr: 'Cuisine',
        parentCode: null,
        isActive: true,
        sortOrder: 20,
      },
    ]);
    prismaService.trainingMaterial.findMany.mockResolvedValue([
      buildMaterialRow({ id: 1, positionId: 'FOH', isRequired: true }),
      buildMaterialRow({ id: 2, positionId: 'ALL', isRequired: true }),
      buildMaterialRow({ id: 3, positionId: 'BOH', isRequired: true }),
    ]);
    prismaService.user.findMany.mockResolvedValue([
      {
        id: 10,
        name: 'Lina Zhao',
        email: 'lina@example.com',
        jobRole: 'front-of-house',
        restaurant: { id: 3, name: 'Paris Opera' },
      },
      {
        id: 11,
        name: 'Ming Zhao',
        email: 'ming@example.com',
        jobRole: 'back-of-house',
        restaurant: { id: 3, name: 'Paris Opera' },
      },
    ]);
    prismaService.trainingMaterialProgress.findMany.mockResolvedValue([
      {
        userId: 10,
        materialId: 1,
        status: 'completed',
        progressPct: 100,
        lastOpenedAt: new Date('2026-05-05T08:00:00.000Z'),
        completedAt: new Date('2026-05-05T08:00:00.000Z'),
      },
      {
        userId: 10,
        materialId: 2,
        status: 'completed',
        progressPct: 100,
        lastOpenedAt: new Date('2026-05-05T09:00:00.000Z'),
        completedAt: new Date('2026-05-05T09:00:00.000Z'),
      },
      {
        userId: 11,
        materialId: 2,
        status: 'completed',
        progressPct: 100,
        lastOpenedAt: new Date('2026-05-05T10:00:00.000Z'),
        completedAt: new Date('2026-05-05T10:00:00.000Z'),
      },
    ]);

    await expect(
      service.getStoreProgress({
        id: 7,
        jobRole: 'store-manager',
        restaurantId: 3,
        store: { id: 3, name: 'Paris Opera' },
        permissions: [],
      }),
    ).resolves.toMatchObject({
      restaurant: { id: 3, name: 'Paris Opera' },
      users: [
        {
          userId: 10,
          requiredTotal: 2,
          requiredCompleted: 2,
          completionPercent: 100,
          lastOpenedAt: '2026-05-05T09:00:00.000Z',
        },
        {
          userId: 11,
          requiredTotal: 2,
          requiredCompleted: 1,
          completionPercent: 50,
          lastOpenedAt: '2026-05-05T10:00:00.000Z',
        },
      ],
      summary: {
        employeeCount: 2,
        completedEmployeeCount: 1,
        averageCompletionPercent: 75,
      },
    });
    expect(prismaService.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { accountStatus: 'approved', restaurantId: 3 },
      }),
    );
  });

  it('excludes quiz-gated materials without a passed attempt from store completion', async () => {
    const { service, prismaService } = createService();

    prismaService.trainingPosition.findMany.mockResolvedValue([
      {
        code: 'ALL',
        nameZh: '全岗通用',
        nameEn: 'All',
        nameFr: 'Tous',
        parentCode: null,
        isActive: true,
        sortOrder: 0,
      },
      {
        code: 'FOH',
        nameZh: '前厅',
        nameEn: 'Front of House',
        nameFr: 'Salle',
        parentCode: null,
        isActive: true,
        sortOrder: 10,
      },
    ]);
    prismaService.trainingMaterial.findMany.mockResolvedValue([
      buildMaterialRow({ id: 1, positionId: 'FOH', isRequired: true }),
      buildMaterialRow({ id: 2, positionId: 'ALL', isRequired: true }),
    ]);
    prismaService.user.findMany.mockResolvedValue([
      {
        id: 10,
        name: 'Mei',
        email: 'mei@example.com',
        jobRole: 'front-of-house',
        restaurant: { id: 3, name: 'Paris Opera' },
      },
    ]);
    prismaService.trainingMaterialProgress.findMany.mockResolvedValue([
      {
        userId: 10,
        materialId: 1,
        status: 'completed',
        progressPct: 100,
        lastOpenedAt: new Date('2026-05-05T08:00:00.000Z'),
        completedAt: new Date('2026-05-05T08:00:00.000Z'),
      },
      {
        userId: 10,
        materialId: 2,
        status: 'completed',
        progressPct: 100,
        lastOpenedAt: new Date('2026-05-05T09:00:00.000Z'),
        completedAt: new Date('2026-05-05T09:00:00.000Z'),
      },
    ]);
    prismaService.trainingQuiz.findMany.mockResolvedValue([{ materialId: 1 }]);
    prismaService.trainingQuizAttempt.findMany.mockResolvedValue([]);

    await expect(
      service.getStoreProgress({
        id: 7,
        jobRole: 'store-manager',
        restaurantId: 3,
        store: { id: 3, name: 'Paris Opera' },
        permissions: [],
      }),
    ).resolves.toMatchObject({
      users: [
        {
          userId: 10,
          requiredTotal: 2,
          requiredCompleted: 1,
          completionPercent: 50,
        },
      ],
      summary: {
        employeeCount: 1,
        completedEmployeeCount: 0,
        averageCompletionPercent: 50,
      },
    });
  });

  it('rejects store progress access without an organization role', async () => {
    const { service } = createService();

    await expect(
      service.getStoreProgress({
        id: 7,
        jobRole: 'front-of-house',
        restaurantId: 3,
        store: { id: 3, name: 'Paris Opera' },
        permissions: ['training.progress.view_store'],
      }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('limits regional manager store progress to assigned restaurants', async () => {
    const { service, prismaService } = createService();

    prismaService.legacyUserManagedRestaurant.findMany.mockResolvedValue([
      { restaurantId: 3 },
      { restaurantId: 8 },
    ]);
    prismaService.trainingPosition.findMany.mockResolvedValue([
      {
        code: 'ALL',
        nameZh: '全岗通用',
        nameEn: 'All',
        nameFr: 'Tous',
        parentCode: null,
        isActive: true,
        sortOrder: 0,
      },
      {
        code: 'FOH',
        nameZh: '前厅',
        nameEn: 'Front of House',
        nameFr: 'Salle',
        parentCode: null,
        isActive: true,
        sortOrder: 10,
      },
    ]);
    prismaService.trainingMaterial.findMany.mockResolvedValue([
      buildMaterialRow({ id: 1, positionId: 'FOH', isRequired: true }),
      buildMaterialRow({ id: 2, positionId: 'ALL', isRequired: true }),
    ]);
    prismaService.user.findMany.mockResolvedValue([
      {
        id: 10,
        name: 'Lina Zhao',
        email: 'lina@example.com',
        jobRole: 'front-of-house',
        restaurant: { id: 3, name: 'Paris Opera' },
      },
    ]);
    prismaService.trainingMaterialProgress.findMany.mockResolvedValue([]);

    await expect(
      service.getStoreProgress({
        id: 7,
        jobRole: 'regional-manager',
        restaurantId: 99,
        store: { id: 99, name: 'Regional Office' },
        permissions: [],
      }),
    ).resolves.toMatchObject({
      restaurant: { id: 0, name: '负责门店' },
      summary: {
        employeeCount: 1,
        completedEmployeeCount: 0,
        averageCompletionPercent: 0,
      },
    });
    expect(
      prismaService.legacyUserManagedRestaurant.findMany,
    ).toHaveBeenCalledWith({
      where: { userId: 7 },
      select: { restaurantId: true },
      orderBy: { restaurantId: 'asc' },
    });
    expect(prismaService.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          accountStatus: 'approved',
          restaurantId: {
            in: [3, 8],
          },
        },
      }),
    );
  });

  it('summarizes all store training progress for holding users', async () => {
    const { service, prismaService } = createService();

    prismaService.trainingPosition.findMany.mockResolvedValue([
      {
        code: 'ALL',
        nameZh: '全岗通用',
        nameEn: 'All',
        nameFr: 'Tous',
        parentCode: null,
        isActive: true,
        sortOrder: 0,
      },
      {
        code: 'FOH',
        nameZh: '前厅',
        nameEn: 'Front of House',
        nameFr: 'Salle',
        parentCode: null,
        isActive: true,
        sortOrder: 10,
      },
      {
        code: 'BOH',
        nameZh: '厨房',
        nameEn: 'Back of House',
        nameFr: 'Cuisine',
        parentCode: null,
        isActive: true,
        sortOrder: 20,
      },
    ]);
    prismaService.trainingMaterial.findMany.mockResolvedValue([
      buildMaterialRow({ id: 1, positionId: 'FOH', isRequired: true }),
      buildMaterialRow({ id: 2, positionId: 'ALL', isRequired: true }),
      buildMaterialRow({ id: 3, positionId: 'BOH', isRequired: true }),
    ]);
    prismaService.user.findMany.mockResolvedValue([
      {
        id: 10,
        name: 'Lina Zhao',
        email: 'lina@example.com',
        jobRole: 'front-of-house',
        restaurant: { id: 3, name: 'Paris Opera' },
      },
      {
        id: 11,
        name: 'Ming Zhao',
        email: 'ming@example.com',
        jobRole: 'back-of-house',
        restaurant: { id: 8, name: 'Paris Marais' },
      },
    ]);
    prismaService.trainingMaterialProgress.findMany.mockResolvedValue([
      {
        userId: 10,
        materialId: 1,
        status: 'completed',
        progressPct: 100,
        lastOpenedAt: new Date('2026-05-05T08:00:00.000Z'),
        completedAt: new Date('2026-05-05T08:00:00.000Z'),
      },
      {
        userId: 10,
        materialId: 2,
        status: 'completed',
        progressPct: 100,
        lastOpenedAt: new Date('2026-05-05T09:00:00.000Z'),
        completedAt: new Date('2026-05-05T09:00:00.000Z'),
      },
      {
        userId: 11,
        materialId: 2,
        status: 'completed',
        progressPct: 100,
        lastOpenedAt: new Date('2026-05-05T10:00:00.000Z'),
        completedAt: new Date('2026-05-05T10:00:00.000Z'),
      },
    ]);

    await expect(
      service.getStoreProgress({
        id: 7,
        jobRole: 'holding',
        restaurantId: 99,
        store: { id: 99, name: 'ZHAO Holding' },
        permissions: [],
      }),
    ).resolves.toMatchObject({
      restaurant: { id: 0, name: '全部门店' },
      users: [
        {
          userId: 10,
          requiredTotal: 2,
          requiredCompleted: 2,
          completionPercent: 100,
        },
        {
          userId: 11,
          requiredTotal: 2,
          requiredCompleted: 1,
          completionPercent: 50,
        },
      ],
      summary: {
        employeeCount: 2,
        completedEmployeeCount: 1,
        averageCompletionPercent: 75,
      },
    });
    expect(prismaService.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          accountStatus: 'approved',
          jobRole: {
            not: 'holding',
          },
        },
      }),
    );
  });

  describe('job-role position mapping', () => {
    it('keeps store manager partner visible when its mapping is missing', async () => {
      const { service, prismaService } = createService();
      prismaService.trainingPosition.findMany.mockResolvedValue([]);
      prismaService.trainingMaterial.findMany.mockResolvedValue([]);

      const result = await service.getDiagnostics();

      expect(result.unmappedJobRoles).toContain('STORE_MANAGER_PARTNER');
    });

    it('upserts a mapping after validating the role and position', async () => {
      const { prismaService, positionService } = createService();
      prismaService.trainingPosition.findUnique.mockResolvedValue({
        isActive: true,
      });
      prismaService.trainingJobRolePosition.upsert.mockResolvedValue({
        jobRole: 'front-host',
        positionCode: 'FRONT_HOST',
        includeDescendants: false,
        grantsAllPositions: false,
      });

      const result = await positionService.upsertJobRolePosition('front-host', {
        positionCode: 'FRONT_HOST',
      });

      expect(result.positionCode).toBe('FRONT_HOST');
      const [upsertArg] = prismaService.trainingJobRolePosition.upsert.mock
        .calls[0] as [{ create: Record<string, unknown> }];
      expect(upsertArg.create).toMatchObject({
        jobRole: 'front-host',
        positionCode: 'FRONT_HOST',
        includeDescendants: false,
        grantsAllPositions: false,
      });
    });

    it('allows configuring the store manager partner mapping', async () => {
      const { prismaService, positionService } = createService();
      prismaService.trainingPosition.findUnique.mockResolvedValue({
        isActive: true,
      });
      prismaService.trainingJobRolePosition.upsert.mockResolvedValue({
        jobRole: 'STORE_MANAGER_PARTNER',
        positionCode: 'STORE_MANAGER_PARTNER',
        includeDescendants: false,
        grantsAllPositions: false,
      });

      await expect(
        positionService.upsertJobRolePosition('STORE_MANAGER_PARTNER', {
          positionCode: 'STORE_MANAGER_PARTNER',
        }),
      ).resolves.toMatchObject({
        jobRole: 'STORE_MANAGER_PARTNER',
        positionCode: 'STORE_MANAGER_PARTNER',
      });
    });

    it('rejects an unknown job role', async () => {
      const { positionService } = createService();

      await expect(
        positionService.upsertJobRolePosition('not-a-role', {
          positionCode: 'FRONT_HOST',
        }),
      ).rejects.toThrow('INVALID_JOB_ROLE');
    });

    it('rejects a position that is missing or inactive', async () => {
      const { prismaService, positionService } = createService();
      prismaService.trainingPosition.findUnique.mockResolvedValue(null);

      await expect(
        positionService.upsertJobRolePosition('front-host', {
          positionCode: 'GHOST',
        }),
      ).rejects.toThrow('TRAINING_POSITION_NOT_FOUND');
    });

    it('deletes an existing mapping', async () => {
      const { prismaService, positionService } = createService();
      prismaService.trainingJobRolePosition.findUnique.mockResolvedValue({
        jobRole: 'front-host',
      });
      prismaService.trainingJobRolePosition.delete.mockResolvedValue({});

      await expect(
        positionService.deleteJobRolePosition('front-host'),
      ).resolves.toEqual({ message: 'TRAINING_JOB_ROLE_POSITION_DELETED' });
    });

    it('throws when deleting a mapping that does not exist', async () => {
      const { prismaService, positionService } = createService();
      prismaService.trainingJobRolePosition.findUnique.mockResolvedValue(null);

      await expect(
        positionService.deleteJobRolePosition('front-host'),
      ).rejects.toThrow('TRAINING_JOB_ROLE_POSITION_NOT_FOUND');
    });
  });
});

function matchObject(shape: Record<string, unknown>): Record<string, unknown> {
  return expect.objectContaining(shape) as Record<string, unknown>;
}

function buildMaterialRow(overrides: {
  id: number;
  positionId: string;
  isRequired: boolean;
}) {
  return {
    id: overrides.id,
    positionId: overrides.positionId,
    type: 'VIDEO',
    isRequired: overrides.isRequired,
    isPrintable: false,
    title: `Training ${overrides.id}`,
    description: null,
    originalName: `training-${overrides.id}.mp4`,
    mimeType: 'video/mp4',
    sizeBytes: BigInt(120),
    bucket: 'company-private-files',
    objectKey: `training/${overrides.id}.mp4`,
    createdAt: new Date('2026-04-27T08:00:00.000Z'),
    updatedAt: new Date('2026-04-27T08:00:00.000Z'),
  };
}

function readIsPrintableFromCreateArgs(
  createArgs: unknown,
): boolean | undefined {
  if (
    typeof createArgs !== 'object' ||
    createArgs === null ||
    !('data' in createArgs)
  ) {
    return undefined;
  }

  const { data } = createArgs;
  if (typeof data !== 'object' || data === null || !('isPrintable' in data)) {
    return undefined;
  }

  return typeof data.isPrintable === 'boolean' ? data.isPrintable : undefined;
}
