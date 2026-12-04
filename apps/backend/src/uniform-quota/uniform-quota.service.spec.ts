import type { Prisma } from '@prisma/client';

import type { PrismaService } from '../prisma/prisma.service';
import { UniformQuotaService } from './uniform-quota.service';

const ORDER_DATE = new Date('2026-12-04T10:00:00.000Z');
const LINE = {
  product: { id: BigInt(218) },
  quantity: 5,
  unitPrice: 6,
  lineTotal: 30,
};

function createClient() {
  return {
    $queryRaw: jest.fn().mockResolvedValue([]),
    uniformSetting: {
      findUnique: jest.fn().mockResolvedValue({ id: 1, quotaMultiplier: 2 }),
    },
    uniformItem: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 2,
          nameZh: '短袖',
          nameFr: 'T-shirt',
          perPersonPerYear: 2,
          products: [{ productId: BigInt(218) }],
        },
      ]),
    },
    uniformStoreHeadcount: {
      findUnique: jest.fn().mockResolvedValue({ headcount: 10 }),
    },
    inventoryMovement: {
      findMany: jest.fn().mockResolvedValue([
        {
          productId: BigInt(218),
          restaurantId: 3,
          source: 'order',
          delta: -30,
          occurredAt: ORDER_DATE,
        },
        {
          productId: BigInt(218),
          restaurantId: 3,
          source: 'monthly',
          delta: -10,
          occurredAt: ORDER_DATE,
        },
      ]),
    },
    purchaseReturnItem: {
      findMany: jest.fn().mockResolvedValue([
        {
          productId: BigInt(218),
          quantity: 2,
          purchaseReturn: { restaurantId: 3 },
        },
      ]),
    },
  };
}

describe('UniformQuotaService', () => {
  const context = { supplierId: 8, restaurantId: 3, orderDate: ORDER_DATE };
  let client: ReturnType<typeof createClient>;
  let service: UniformQuotaService;

  beforeEach(() => {
    client = createClient();
    service = new UniformQuotaService(client as unknown as PrismaService);
  });

  const price = (overrides = {}) =>
    service.priceOrderLines(
      client as unknown as Prisma.TransactionClient,
      { ...context, ...overrides },
      [LINE],
    );

  it('counts orders and office entries, minus returns', async () => {
    const status = await service.getStoreStatus(3, ORDER_DATE);

    expect(status.year).toBe(2026);
    expect(status.items[0]).toMatchObject({
      quota: 40,
      used: 38,
      remaining: 2,
    });
  });

  it('locks the store, then splits the order at the remainder', async () => {
    const lines = await price();

    expect(client.$queryRaw).toHaveBeenCalledTimes(1);
    expect(lines).toEqual([
      expect.objectContaining({ quantity: 2, unitPrice: 6 }),
      expect.objectContaining({ quantity: 3, unitPrice: 12, overQuota: true }),
    ]);
  });

  it('ignores the movements of the order being edited', async () => {
    await price({ excludeOrderId: 42 });

    expect(client.inventoryMovement.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          NOT: {
            source: { in: ['order', 'order-update', 'order-delete'] },
            sourceId: '42',
          },
        }) as unknown,
      }),
    );
  });

  it('prices an edited order only against what came before it', async () => {
    await price({ excludeOrderId: 42 });

    expect(client.inventoryMovement.findMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        occurredAt: { gte: expect.any(Date) as unknown, lt: ORDER_DATE },
      }) as unknown,
      select: expect.any(Object) as unknown,
    });
    expect(client.purchaseReturnItem.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          purchaseReturn: expect.objectContaining({
            purchaseOrder: {
              createdAt: { gte: expect.any(Date) as unknown, lt: ORDER_DATE },
            },
          }) as unknown,
        }) as unknown,
      }),
    );
  });

  it('uses the Paris year of the order date', async () => {
    const status = await service.getStoreStatus(
      3,
      new Date('2026-12-31T23:30:00.000Z'),
    );

    expect(status.year).toBe(2027);
  });

  it('leaves other suppliers alone', async () => {
    const lines = await price({ supplierId: 6 });

    expect(lines).toEqual([LINE]);
    expect(client.$queryRaw).not.toHaveBeenCalled();
  });
});
