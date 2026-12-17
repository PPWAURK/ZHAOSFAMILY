import { ForbiddenException } from '@nestjs/common';
import { DashboardNewsService } from './dashboard-news.service';
import type { DashboardNewsActor } from './dashboard-news.types';

describe('DashboardNewsService publish notifications', () => {
  function createService() {
    const prismaService = {
      dashboardPost: {
        create: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      dashboardPostReadReceipt: {
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      user: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const executeTransaction = <T>(
      callback: (transaction: typeof prismaService) => Promise<T>,
    ): Promise<T> => callback(prismaService);
    prismaService.$transaction = jest.fn(executeTransaction);
    const mediaService = { deleteFile: jest.fn() };
    const notificationsService = {
      sendToUsers: jest.fn().mockResolvedValue(undefined),
      registerToken: jest.fn(),
      unregisterToken: jest.fn(),
    };

    return {
      prismaService,
      notificationsService,
      service: new DashboardNewsService(
        mediaService as never,
        prismaService as never,
        notificationsService as never,
      ),
    };
  }

  const holdingActor: DashboardNewsActor = {
    id: 1,
    jobRole: 'holding',
    restaurantId: 99,
    userLevel: 3,
  };

  const createDto = {
    title: 'Promo de printemps',
    summary: 'Summary',
    body: 'Body',
    category: 'operations',
    visibility: 'public',
  };

  function createdPostRow() {
    return {
      id: 7,
      title: 'Promo de printemps',
      summary: 'Summary',
      body: 'Body',
      category: 'operations',
      visibility: 'public',
      tagsJson: '[]',
      attachmentName: null,
      attachmentMimeType: null,
      attachmentSizeBytes: null,
      attachmentBucket: null,
      attachmentObjectKey: null,
      restaurantId: 99,
      restaurant: { id: 99, name: 'ZHAO Holding' },
      author: { id: 1, name: 'Admin', email: 'admin@zhao.test' },
      createdAt: new Date('2026-06-18T08:00:00.000Z'),
      updatedAt: new Date('2026-06-18T08:00:00.000Z'),
    };
  }

  it('broadcasts a published post to approved users grouped by language', async () => {
    const { service, prismaService, notificationsService } = createService();
    prismaService.dashboardPost.create.mockResolvedValue(createdPostRow());
    prismaService.user.findMany.mockResolvedValue([
      { id: 2, restaurantId: 2, preferredLanguage: 'zh' },
      { id: 3, restaurantId: 3, preferredLanguage: 'zh' },
      { id: 4, restaurantId: 2, preferredLanguage: 'en' },
    ]);

    await service.createPost(holdingActor, createDto);

    // Excludes the author and only targets approved users.
    expect(prismaService.user.findMany).toHaveBeenCalledWith({
      where: {
        accountStatus: 'approved',
        id: { not: 1 },
      },
      select: {
        id: true,
        restaurantId: true,
        jobRole: true,
        preferredLanguage: true,
      },
    });
    expect(
      prismaService.dashboardPostReadReceipt.createMany,
    ).toHaveBeenCalledWith({
      data: [
        { postId: 7, userId: 2, restaurantId: 2 },
        { postId: 7, userId: 3, restaurantId: 3 },
        { postId: 7, userId: 4, restaurantId: 2 },
      ],
    });
    expect(notificationsService.sendToUsers).toHaveBeenCalledTimes(2);
    expect(notificationsService.sendToUsers).toHaveBeenCalledWith(
      [2, 3],
      expect.objectContaining({
        title: '有一则新消息想和你分享',
        data: { type: 'dashboard-news', postId: '7' },
      }),
    );
    expect(notificationsService.sendToUsers).toHaveBeenCalledWith(
      [4],
      expect.objectContaining({ title: 'Something new to share with you' }),
    );
  });

  it('uses a plain-text title in push notifications', async () => {
    const { service, prismaService, notificationsService } = createService();
    prismaService.dashboardPost.create.mockResolvedValue({
      ...createdPostRow(),
      title: '[[zhao-style:size=20;weight=700]]Promo[[/zhao-style]] update',
    });
    prismaService.user.findMany.mockResolvedValue([
      { id: 2, restaurantId: 2, preferredLanguage: 'zh' },
    ]);

    await service.createPost(holdingActor, createDto);

    expect(notificationsService.sendToUsers).toHaveBeenCalledWith(
      [2],
      expect.objectContaining({
        body: '新公告《Promo update》已发布，欢迎来看看。',
      }),
    );
  });

  it('saves management visibility and only notifies management roles', async () => {
    const { service, prismaService, notificationsService } = createService();
    prismaService.dashboardPost.create.mockResolvedValue({
      ...createdPostRow(),
      visibility: 'management',
    });
    prismaService.user.findMany.mockResolvedValue([
      {
        id: 2,
        restaurantId: 2,
        jobRole: 'store-manager',
        preferredLanguage: 'zh',
      },
      {
        id: 3,
        restaurantId: 3,
        jobRole: 'front-server',
        preferredLanguage: 'zh',
      },
      {
        id: 4,
        restaurantId: 2,
        jobRole: 'front-assistant,front-host',
        preferredLanguage: 'en',
      },
    ]);

    await service.createPost(holdingActor, {
      ...createDto,
      visibility: 'management',
    });

    const [createCall] = prismaService.dashboardPost.create.mock.calls as [
      [{ data: { visibility: string } }],
    ];
    expect(createCall[0].data.visibility).toBe('management');
    expect(notificationsService.sendToUsers).toHaveBeenCalledTimes(2);
    expect(notificationsService.sendToUsers).toHaveBeenCalledWith(
      [2],
      expect.objectContaining({ title: '有一则新消息想和你分享' }),
    );
    expect(notificationsService.sendToUsers).toHaveBeenCalledWith(
      [4],
      expect.objectContaining({ title: 'Something new to share with you' }),
    );
  });

  it('does not notify when there is no audience', async () => {
    const { service, prismaService, notificationsService } = createService();
    prismaService.dashboardPost.create.mockResolvedValue(createdPostRow());
    prismaService.user.findMany.mockResolvedValue([]);

    await service.createPost(holdingActor, createDto);

    expect(notificationsService.sendToUsers).not.toHaveBeenCalled();
  });

  it('rejects publishing by a non-holding actor before any push', async () => {
    const { service, prismaService, notificationsService } = createService();

    await expect(
      service.createPost(
        { ...holdingActor, jobRole: 'front-of-house' },
        createDto,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prismaService.dashboardPost.create).not.toHaveBeenCalled();
    expect(notificationsService.sendToUsers).not.toHaveBeenCalled();
  });

  it('does not include management visibility for line-staff readers', async () => {
    const { service, prismaService } = createService();

    await service.listPosts(
      {
        id: 8,
        jobRole: 'front-server',
        restaurantId: 2,
        userLevel: 0,
      },
      {},
    );

    expect(prismaService.dashboardPost.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [
            {
              OR: [{ visibility: 'public' }, { visibility: 'team' }],
            },
            {},
          ],
        },
      }),
    );
  });

  it('includes management visibility for management readers', async () => {
    const { service, prismaService } = createService();

    await service.listPosts(
      {
        id: 9,
        jobRole: 'front-assistant,front-host',
        restaurantId: 2,
        userLevel: 0,
      },
      {},
    );

    expect(prismaService.dashboardPost.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [
            {
              OR: [
                { visibility: 'public' },
                { visibility: 'team' },
                { visibility: 'management' },
                { visibility: 'private' },
              ],
            },
            {},
          ],
        },
      }),
    );
  });

  it('records a first read confirmation and keeps repeated confirmations idempotent', async () => {
    const { service, prismaService } = createService();
    const confirmedAt = new Date('2026-07-27T10:00:00.000Z');
    prismaService.dashboardPost.findFirst.mockResolvedValue({
      id: 7,
      readTrackingStartedAt: new Date('2026-07-27T09:00:00.000Z'),
    });
    prismaService.dashboardPostReadReceipt.findFirst
      .mockResolvedValueOnce({ readAt: null })
      .mockResolvedValueOnce({ readAt: confirmedAt });

    const first = await service.confirmRead(
      { ...holdingActor, id: 2, jobRole: 'front-server' },
      7,
    );
    const second = await service.confirmRead(
      { ...holdingActor, id: 2, jobRole: 'front-server' },
      7,
    );

    expect(first.isRequired).toBe(true);
    expect(first.confirmedAt).not.toBeNull();
    expect(second).toEqual({
      isRequired: true,
      confirmedAt: confirmedAt.toISOString(),
    });
    expect(
      prismaService.dashboardPostReadReceipt.updateMany,
    ).toHaveBeenCalledTimes(1);
  });

  it('rejects confirmation by a user outside the fixed audience', async () => {
    const { service, prismaService } = createService();
    prismaService.dashboardPost.findFirst.mockResolvedValue({
      id: 7,
      readTrackingStartedAt: new Date('2026-07-27T09:00:00.000Z'),
    });
    prismaService.dashboardPostReadReceipt.findFirst.mockResolvedValue(null);

    await expect(
      service.confirmRead(
        { ...holdingActor, id: 8, jobRole: 'front-server' },
        7,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('restricts reading-status details to holding users', async () => {
    const { service, prismaService } = createService();

    await expect(
      service.getReadStatus({ ...holdingActor, jobRole: 'store-manager' }, 7),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prismaService.dashboardPost.findUnique).not.toHaveBeenCalled();
  });

  it('uses the establishment captured at publication for reading details', async () => {
    const { service, prismaService } = createService();
    prismaService.dashboardPost.findUnique.mockResolvedValue({
      readTrackingStartedAt: new Date('2026-10-01T08:00:00Z'),
    });
    prismaService.dashboardPostReadReceipt.findMany.mockResolvedValue([
      {
        readAt: new Date('2026-10-02T08:00:00Z'),
        user: { id: 2, name: 'Partner' },
        restaurant: { name: 'Original store' },
      },
    ]);

    const status = await service.getReadStatus(holdingActor, 7);

    expect(status.read[0].restaurantName).toBe('Original store');
  });

  describe('updatePost', () => {
    const existingRow = {
      authorId: 1,
      visibility: 'public',
      readTrackingStartedAt: new Date('2026-10-01T08:00:00Z'),
      attachmentObjectKey: null,
    };

    it('rejects editing by a non-holding actor', async () => {
      const { service, prismaService } = createService();

      await expect(
        service.updatePost({ ...holdingActor, jobRole: 'store-manager' }, 7, {
          title: 'x',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prismaService.dashboardPost.update).not.toHaveBeenCalled();
    });

    it('updates only the provided fields without touching receipts', async () => {
      const { service, prismaService, notificationsService } = createService();
      prismaService.dashboardPost.findUnique.mockResolvedValue(existingRow);
      prismaService.dashboardPost.update.mockResolvedValue({
        ...createdPostRow(),
        title: 'New title',
      });

      const result = await service.updatePost(holdingActor, 7, {
        title: ' New title ',
      });

      expect(prismaService.dashboardPost.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 7 },
          data: { title: 'New title' },
        }),
      );
      expect(result.title).toBe('New title');
      expect(
        prismaService.dashboardPostReadReceipt.createMany,
      ).not.toHaveBeenCalled();
      expect(notificationsService.sendToUsers).not.toHaveBeenCalled();
    });

    it('syncs receipts and notifies only newly added users when visibility changes', async () => {
      const { service, prismaService, notificationsService } = createService();
      prismaService.dashboardPost.findUnique.mockResolvedValue(existingRow);
      prismaService.dashboardPost.update.mockResolvedValue({
        ...createdPostRow(),
        visibility: 'management',
      });
      prismaService.user.findMany.mockResolvedValue([
        {
          id: 2,
          restaurantId: 5,
          jobRole: 'store-manager',
          preferredLanguage: 'fr',
        },
        {
          id: 3,
          restaurantId: 5,
          jobRole: 'regional-manager',
          preferredLanguage: 'fr',
        },
        { id: 4, restaurantId: 5, jobRole: 'waiter', preferredLanguage: 'fr' },
      ]);
      prismaService.dashboardPostReadReceipt.findMany
        .mockResolvedValueOnce([{ userId: 2 }, { userId: 4 }])
        .mockResolvedValue([]);

      await service.updatePost(holdingActor, 7, { visibility: 'management' });

      expect(
        prismaService.dashboardPostReadReceipt.deleteMany,
      ).toHaveBeenCalledWith({
        where: { postId: 7, userId: { in: [4] } },
      });
      expect(
        prismaService.dashboardPostReadReceipt.createMany,
      ).toHaveBeenCalledWith({
        data: [{ postId: 7, userId: 3, restaurantId: 5 }],
      });
      expect(notificationsService.sendToUsers).toHaveBeenCalledWith(
        [3],
        expect.anything(),
      );
    });

    it('matches management job roles by case and ignores legacy aliases', async () => {
      const { service, prismaService } = createService();
      prismaService.dashboardPost.findUnique.mockResolvedValue(existingRow);
      prismaService.dashboardPost.update.mockResolvedValue({
        ...createdPostRow(),
        visibility: 'management',
      });
      const row = (id: number, jobRole: string) => ({
        id,
        restaurantId: 5,
        jobRole,
        preferredLanguage: 'fr',
      });
      prismaService.user.findMany.mockResolvedValue([
        row(2, ' Store-Manager '),
        row(3, 'front-server, FRONT-MANAGER'),
        row(4, 'RM'),
        row(5, 'SM'),
        row(6, 'STORE_MANAGER_PARTNER'),
      ]);
      prismaService.dashboardPostReadReceipt.findMany.mockResolvedValue([]);

      await service.updatePost(holdingActor, 7, { visibility: 'management' });

      expect(
        prismaService.dashboardPostReadReceipt.createMany,
      ).toHaveBeenCalledWith({
        data: [
          { postId: 7, userId: 2, restaurantId: 5 },
          { postId: 7, userId: 3, restaurantId: 5 },
        ],
      });
    });
  });
});
