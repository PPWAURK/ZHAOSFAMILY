import { BadRequestException } from '@nestjs/common';

import type { PrismaService } from '../prisma/prisma.service';
import { UniformQuotaAdminService } from './uniform-quota-admin.service';
import type { UniformQuotaService } from './uniform-quota.service';

describe('UniformQuotaAdminService', () => {
  const prisma = {
    uniformItem: { count: jest.fn() },
    product: { count: jest.fn() },
    $transaction: jest.fn(),
  };
  const service = new UniformQuotaAdminService(
    prisma as unknown as PrismaService,
    {} as UniformQuotaService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('rejects a product linked to two uniform kinds', async () => {
    await expect(
      service.saveRules({
        quotaMultiplier: 2,
        items: [
          { id: 1, perPerson: 1, productIds: ['218'] },
          { id: 2, perPerson: 2, productIds: ['218'] },
        ],
      }),
    ).rejects.toEqual(
      new BadRequestException('UNIFORM_PRODUCT_ASSIGNED_TWICE'),
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects products from another supplier', async () => {
    prisma.uniformItem.count.mockResolvedValue(1);
    prisma.product.count.mockResolvedValue(0);

    await expect(
      service.saveRules({
        quotaMultiplier: 2,
        items: [{ id: 1, perPerson: 1, productIds: ['11'] }],
      }),
    ).rejects.toEqual(new BadRequestException('UNIFORM_PRODUCT_NOT_ALLOWED'));
  });
});
