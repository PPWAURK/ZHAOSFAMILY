import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { InventoryOfficeCatalogService } from './inventory-office-catalog.service';
import {
  accumulateTotals,
  InventoryOverviewService,
} from './inventory-overview.service';

type AsyncMock = jest.Mock<Promise<unknown>, unknown[]>;

const ZERO = { opening: 0, purchased: 0, withdrawn: 0, adjustment: 0 };

describe('accumulateTotals', () => {
  it('routes each source to its column', () => {
    const rows = [
      { productId: 1n, source: 'opening', delta: 50 },
      { productId: 1n, source: 'purchase', delta: 30 },
      { productId: 1n, source: 'manual', delta: 5 },
      { productId: 1n, source: 'manual', delta: -2 },
      { productId: 1n, source: 'order', delta: -10 },
      { productId: 1n, source: 'monthly', delta: -4 },
      { productId: 1n, source: 'adjustment', delta: -3 },
    ];
    const totals = rows.reduce(accumulateTotals, ZERO);
    expect(totals).toEqual({
      opening: 50,
      purchased: 35,
      withdrawn: 16,
      adjustment: -3,
    });
  });
});

describe('InventoryOverviewService.getOverview', () => {
  function build() {
    const groupBy = jest.fn() as AsyncMock;
    const findMany = jest.fn() as AsyncMock;
    const prisma = { inventoryMovement: { groupBy, findMany } };
    const catalog = {
      listProducts: jest.fn().mockResolvedValue([
        {
          id: '216',
          reference: 'B1',
          nameCn: '名片',
          designationFr: 'Carte',
          specification: null,
          unit: null,
          isActive: true,
        },
      ]),
      stockByProduct: jest.fn().mockResolvedValue({ '216': 61 }),
    };
    const service = new InventoryOverviewService(
      prisma as unknown as PrismaService,
      catalog as unknown as InventoryOfficeCatalogService,
    );
    return { service, groupBy, findMany };
  }

  it('carries earlier stock into the opening and keeps remaining equal to stock', async () => {
    const { service, groupBy, findMany } = build();
    groupBy
      // before the year
      .mockResolvedValueOnce([{ productId: 216n, _sum: { delta: 6 } }])
      // in-year by source (manual excluded)
      .mockResolvedValueOnce([
        { productId: 216n, source: 'opening', _sum: { delta: 25 } },
        { productId: 216n, source: 'purchase', _sum: { delta: 40 } },
        { productId: 216n, source: 'order-update', _sum: { delta: -8 } },
      ])
      // manual in / out
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ productId: 216n, _sum: { delta: -2 } }]);
    findMany.mockResolvedValue([
      {
        productId: 216n,
        delta: 40,
        totalPriceHt: new Prisma.Decimal('100'),
      },
    ]);

    const result = await service.getOverview(8, 2026);

    expect(result.lines[0]).toMatchObject({
      opening: 31,
      purchased: 40,
      withdrawn: 10,
      adjustment: 0,
      remaining: 61,
      stock: 61,
      lastUnitPriceHt: '2.50',
    });
  });
});
