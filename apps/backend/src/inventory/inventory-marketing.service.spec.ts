import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { InventoryMarketingService } from './inventory-marketing.service';
import type { InventoryOfficeCatalogService } from './inventory-office-catalog.service';

type AsyncMock = jest.Mock<Promise<unknown>, unknown[]>;

function build() {
  const table = () => ({
    findMany: jest.fn().mockResolvedValue([]) as AsyncMock,
    count: jest.fn().mockResolvedValue(1) as AsyncMock,
    create: jest.fn() as AsyncMock,
    update: jest.fn() as AsyncMock,
    delete: jest.fn() as AsyncMock,
    upsert: jest.fn() as AsyncMock,
    deleteMany: jest.fn() as AsyncMock,
  });
  const prisma = {
    marketingItem: table(),
    marketingQuantity: table(),
    marketingAdFee: table(),
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation(
    (run: (tx: typeof prisma) => Promise<unknown>) => run(prisma),
  );
  const catalog = {
    listStores: jest.fn().mockResolvedValue([]),
    assertStoresExist: jest.fn(),
  };
  const service = new InventoryMarketingService(
    prisma as unknown as PrismaService,
    catalog as unknown as InventoryOfficeCatalogService,
  );
  return { prisma, catalog, service };
}

function knownError(code: string): Error {
  return new Prisma.PrismaClientKnownRequestError('x', {
    code,
    clientVersion: 'test',
  });
}

describe('InventoryMarketingService', () => {
  it('returns the month with quantities and fees keyed by store', async () => {
    const { prisma, service } = build();
    prisma.marketingItem.findMany.mockResolvedValue([
      {
        id: 3,
        month: '2026-05',
        name: 'Affiche A5',
        priceMode: 'total',
        price: new Prisma.Decimal('95'),
        quantities: [{ restaurantId: 7, quantity: 18 }],
      },
    ]);
    prisma.marketingAdFee.findMany.mockResolvedValue([
      { restaurantId: 7, amount: new Prisma.Decimal('254.23') },
    ]);

    const result = await service.getMonth('2026-05');

    expect(result.items[0]).toMatchObject({
      price: 95,
      priceMode: 'total',
      quantities: { 7: 18 },
    });
    expect(result.adFees).toEqual({ 7: 254.23 });
  });

  it('upserts typed cells and deletes the cleared ones', async () => {
    const { prisma, service } = build();

    await service.saveCells({
      quantities: [
        { itemId: 3, restaurantId: 7, quantity: 18 },
        { itemId: 3, restaurantId: 8, quantity: 0 },
      ],
      adFees: [{ month: '2026-05', restaurantId: 7, amount: 250 }],
    });

    expect(prisma.marketingQuantity.upsert).toHaveBeenCalledTimes(1);
    expect(prisma.marketingQuantity.deleteMany).toHaveBeenCalledWith({
      where: { itemId: 3, restaurantId: 8 },
    });
    expect(prisma.marketingAdFee.upsert).toHaveBeenCalledTimes(1);
  });

  it('rejects quantities for an unknown item before writing', async () => {
    const { prisma, service } = build();
    prisma.marketingItem.count.mockResolvedValue(0);

    await expect(
      service.saveCells({
        quantities: [{ itemId: 99, restaurantId: 7, quantity: 1 }],
        adFees: [],
      }),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a second item with the same name in a month', async () => {
    const { prisma, service } = build();
    prisma.marketingItem.create.mockRejectedValue(knownError('P2002'));

    await expect(
      service.createItem({ month: '2026-05', name: ' Affiche ' }),
    ).rejects.toThrow('MARKETING_ITEM_EXISTS');
  });

  it('clears a price with null and reports a missing item', async () => {
    const { prisma, service } = build();
    prisma.marketingItem.update.mockRejectedValue(knownError('P2025'));

    await expect(service.updateItem(5, { price: null })).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.marketingItem.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { price: null } }),
    );
  });
});
