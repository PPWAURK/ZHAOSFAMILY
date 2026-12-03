import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { InventoryOfficeCatalogService } from './inventory-office-catalog.service';
import {
  buildCells,
  InventoryWithdrawalsService,
} from './inventory-withdrawals.service';

type AsyncMock = jest.Mock<Promise<unknown>, unknown[]>;

const APRIL = new Date('2026-04-10T10:00:00.000Z');

describe('buildCells', () => {
  it('splits a cell into platform, manual and extra parts', () => {
    const cells = buildCells([
      {
        productId: 219n,
        restaurantId: 7,
        source: 'order',
        delta: -16,
        occurredAt: APRIL,
      },
      {
        productId: 219n,
        restaurantId: 7,
        source: 'order-delete',
        delta: 4,
        occurredAt: APRIL,
      },
      {
        productId: 219n,
        restaurantId: 7,
        source: 'monthly',
        delta: -3,
        occurredAt: APRIL,
      },
      {
        productId: 219n,
        restaurantId: 7,
        source: 'manual',
        delta: -1,
        occurredAt: APRIL,
      },
      {
        productId: 219n,
        restaurantId: 7,
        source: 'manual',
        delta: 9,
        occurredAt: APRIL,
      },
      {
        productId: 219n,
        restaurantId: null,
        source: 'order',
        delta: -5,
        occurredAt: APRIL,
      },
    ]);
    expect(cells).toEqual([
      {
        productId: '219',
        restaurantId: 7,
        month: '2026-04',
        platform: 12,
        manual: 1,
        extra: 3,
      },
    ]);
  });
});

describe('InventoryWithdrawalsService.saveCells', () => {
  function build() {
    const upsert = jest.fn() as AsyncMock;
    const deleteMany = jest.fn() as AsyncMock;
    const findMany = jest.fn().mockResolvedValue([]) as AsyncMock;
    const tx = { inventoryMovement: { upsert, deleteMany } };
    const prisma = {
      inventoryMovement: { findMany },
      $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
    };
    const catalog = {
      assertOfficeProducts: jest.fn().mockResolvedValue(new Map()),
      assertStoresExist: jest.fn().mockResolvedValue(undefined),
      stockByProduct: jest.fn().mockResolvedValue({ '219': 80 }),
    };
    const service = new InventoryWithdrawalsService(
      prisma as unknown as PrismaService,
      catalog as unknown as InventoryOfficeCatalogService,
    );
    return { service, upsert, deleteMany, findMany, catalog };
  }

  it('upserts the extra part by cell key and deletes cleared cells', async () => {
    const { service, upsert, deleteMany, findMany } = build();
    findMany.mockResolvedValue([
      {
        productId: 219n,
        restaurantId: 7,
        source: 'monthly',
        delta: -3,
        occurredAt: APRIL,
      },
    ]);

    const result = await service.saveCells(
      8,
      [
        { productId: 219, restaurantId: 7, month: '2026-04', extra: 3 },
        { productId: 219, restaurantId: 8, month: '2026-04', extra: 0 },
      ],
      42,
    );

    const upsertArg = upsert.mock.calls[0][0] as {
      where: { dedupeKey: string };
      update: { delta: number };
      create: { source: string; restaurantId: number; occurredAt: Date };
    };
    expect(upsertArg.where.dedupeKey).toBe('monthly:219:2026-04:7');
    expect(upsertArg.update.delta).toBe(-3);
    expect(upsertArg.create).toMatchObject({
      source: 'monthly',
      restaurantId: 7,
    });
    expect(upsertArg.create.occurredAt.toISOString()).toBe(
      '2026-04-01T12:00:00.000Z',
    );
    expect(deleteMany).toHaveBeenCalledWith({
      where: { dedupeKey: 'monthly:219:2026-04:8' },
    });
    expect(result.cells).toEqual([
      expect.objectContaining({ restaurantId: 7, extra: 3 }),
      expect.objectContaining({ restaurantId: 8, extra: 0, platform: 0 }),
    ]);
    expect(result.stockByProductId).toEqual({ '219': 80 });
  });

  it('checks that products belong to the chosen supplier', async () => {
    const { service, catalog } = build();
    await service.saveCells(
      6,
      [{ productId: 219, restaurantId: 7, month: '2026-04', extra: 1 }],
      42,
    );
    expect(catalog.assertOfficeProducts).toHaveBeenCalledWith(['219'], 6);
  });

  it('accepts a negative extra while the cell total stays positive', async () => {
    const { service, upsert, findMany } = build();
    findMany.mockResolvedValue([
      {
        productId: 219n,
        restaurantId: 7,
        source: 'order',
        delta: -32,
        occurredAt: APRIL,
      },
    ]);
    await service.saveCells(
      8,
      [{ productId: 219, restaurantId: 7, month: '2026-04', extra: -24 }],
      42,
    );
    const arg = upsert.mock.calls[0][0] as { update: { delta: number } };
    expect(arg.update.delta).toBe(24);

    await expect(
      service.saveCells(
        8,
        [{ productId: 219, restaurantId: 7, month: '2026-04', extra: -33 }],
        42,
      ),
    ).rejects.toThrow('CELL_TOTAL_NEGATIVE');
  });

  it('rejects a future month before writing anything', async () => {
    const { service, upsert } = build();
    await expect(
      service.saveCells(
        8,
        [{ productId: 219, restaurantId: 7, month: '2099-01', extra: 1 }],
        42,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(upsert).not.toHaveBeenCalled();
  });
});
