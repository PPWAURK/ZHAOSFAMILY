import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { InventoryOfficeCatalogService } from './inventory-office-catalog.service';
import {
  InventoryPurchasesService,
  toPurchaseItem,
} from './inventory-purchases.service';

type AsyncMock = jest.Mock<Promise<unknown>, unknown[]>;

function build() {
  const prisma = {
    inventoryMovement: {
      findUnique: jest.fn() as AsyncMock,
      create: jest.fn() as AsyncMock,
      update: jest.fn() as AsyncMock,
      delete: jest.fn() as AsyncMock,
    },
    user: { findMany: jest.fn().mockResolvedValue([]) as AsyncMock },
  };
  const catalog = {
    assertOfficeSupplier: jest.fn(),
    assertOfficeProducts: jest.fn().mockResolvedValue(new Map()),
    stockByProduct: jest.fn().mockResolvedValue({ '216': 12 }),
  };
  const service = new InventoryPurchasesService(
    prisma as unknown as PrismaService,
    catalog as unknown as InventoryOfficeCatalogService,
  );
  return { prisma, catalog, service };
}

describe('toPurchaseItem', () => {
  it('derives the unit price from the batch total', () => {
    const item = toPurchaseItem(
      {
        id: 9n,
        productId: 216n,
        delta: 40,
        totalPriceHt: new Prisma.Decimal('100'),
        occurredAt: new Date('2026-03-02T12:00:00.000Z'),
        reason: null,
        product: { nameCn: '名片', designationFr: 'Carte' },
      } as unknown as Parameters<typeof toPurchaseItem>[0],
      'Bureau',
    );
    expect(item).toMatchObject({
      id: '9',
      quantity: 40,
      totalPriceHt: '100.00',
      unitPriceHt: '2.50',
      handlerName: 'Bureau',
    });
  });
});

describe('InventoryPurchasesService', () => {
  it('refuses to delete a movement that is not a purchase', async () => {
    const { prisma, service } = build();
    prisma.inventoryMovement.findUnique.mockResolvedValue({
      source: 'order',
      productId: 216n,
    });
    await expect(service.remove('5')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.inventoryMovement.delete).not.toHaveBeenCalled();
  });

  it('rejects a non-numeric id without querying', async () => {
    const { prisma, service } = build();
    await expect(service.remove('abc')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.inventoryMovement.findUnique).not.toHaveBeenCalled();
  });

  it('books the stocktake difference as an adjustment', async () => {
    const { prisma, service } = build();
    const result = await service.adjust(
      { productId: 216, countedQuantity: 9 },
      42,
    );
    expect(result).toEqual({
      productId: '216',
      previousStock: 12,
      countedQuantity: 9,
      delta: -3,
    });
    expect(prisma.inventoryMovement.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        delta: -3,
        source: 'adjustment',
        reason: 'Stocktake',
      }) as unknown,
    });
  });

  it('writes nothing when the count matches the stock', async () => {
    const { prisma, service } = build();
    await service.adjust({ productId: 216, countedQuantity: 12 }, 42);
    expect(prisma.inventoryMovement.create).not.toHaveBeenCalled();
  });
});
