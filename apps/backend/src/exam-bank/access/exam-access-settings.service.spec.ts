import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import { ExamAccessSettingsService } from './exam-access-settings.service';

function build(row: { isRestricted: boolean; allowedRoleIds: unknown } | null) {
  const prisma = {
    examAccessSetting: {
      findUnique: jest.fn().mockResolvedValue(row),
      upsert: jest.fn().mockResolvedValue({}),
    },
    userRole: { findMany: jest.fn().mockResolvedValue([]) },
    role: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn() },
  };
  const service = new ExamAccessSettingsService(
    prisma as unknown as PrismaService,
  );
  return { prisma, service };
}

describe('ExamAccessSettingsService', () => {
  it('lets everyone in when no setting row exists', async () => {
    const { service, prisma } = build(null);
    await expect(service.canTake(7, [])).resolves.toBe(true);
    expect(prisma.userRole.findMany).not.toHaveBeenCalled();
  });

  it('lets an examiner in without looking up roles', async () => {
    const { service, prisma } = build({
      isRestricted: true,
      allowedRoleIds: [],
    });
    await expect(service.canTake(7, ['exam.session.manage'])).resolves.toBe(
      true,
    );
    expect(prisma.userRole.findMany).not.toHaveBeenCalled();
  });

  it('lets a user in through an allowed role', async () => {
    const { service, prisma } = build({
      isRestricted: true,
      allowedRoleIds: [2],
    });
    prisma.userRole.findMany.mockResolvedValue([{ roleId: 2 }]);
    await expect(service.canTake(7, [])).resolves.toBe(true);
  });

  it('blocks a user whose roles are not allowed', async () => {
    const { service, prisma } = build({
      isRestricted: true,
      allowedRoleIds: [2],
    });
    prisma.userRole.findMany.mockResolvedValue([{ roleId: 4 }]);
    await expect(service.canTake(7, [])).resolves.toBe(false);
  });

  it('reads the setting once within the cache window', async () => {
    const { service, prisma } = build({
      isRestricted: false,
      allowedRoleIds: [],
    });
    await service.canTake(1, []);
    await service.canTake(2, []);
    expect(prisma.examAccessSetting.findUnique).toHaveBeenCalledTimes(1);
  });

  it('rejects an update that names a role that does not exist', async () => {
    const { service, prisma } = build({
      isRestricted: true,
      allowedRoleIds: [],
    });
    prisma.role.count.mockResolvedValue(1);
    await expect(
      service.update({ isRestricted: true, allowedRoleIds: [2, 99] }, 5),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.examAccessSetting.upsert).not.toHaveBeenCalled();
  });

  it('saves the update and applies it immediately', async () => {
    const { service, prisma } = build({
      isRestricted: true,
      allowedRoleIds: [],
    });
    prisma.role.count.mockResolvedValue(1);
    await service.canTake(1, []);
    prisma.examAccessSetting.findUnique.mockResolvedValue({
      isRestricted: false,
      allowedRoleIds: [],
    });
    await service.update({ isRestricted: false, allowedRoleIds: [2] }, 5);
    const call = prisma.examAccessSetting.upsert.mock.calls[0] as [
      { update: Record<string, unknown> },
    ];
    expect(call[0].update).toEqual({
      isRestricted: false,
      allowedRoleIds: [2],
      updatedByUserId: 5,
    });
    await expect(service.canTake(1, [])).resolves.toBe(true);
  });
});
