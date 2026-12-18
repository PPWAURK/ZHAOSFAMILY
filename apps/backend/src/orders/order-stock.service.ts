import { BadRequestException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { PreparedOrderItem } from './order-document-items.service';

export type ExistingOrderItemQuantity = {
  productId: bigint;
  quantity: number;
};

export /** Store and business date written on every order-generated stock movement. */
type OrderStockContext = {
  orderId: number;
  restaurantId: number;
  occurredAt: Date;
  userId: number;
};

// Suppliers whose orders block on insufficient stock.
const STOCK_ENFORCED_SUPPLIER_IDS = new Set([8]);
// Suppliers whose orders are booked as inventory movements (office inventory tabs).
const STOCK_TRACKED_SUPPLIER_IDS = new Set([8, 6]);

@Injectable()
export class OrderStockService {
  constructor(private readonly prismaService: PrismaService) {}

  async assertStockAvailable(
    supplierId: number,
    selectedItems: PreparedOrderItem[],
  ): Promise<void> {
    if (!this.isStockEnforcedSupplier(supplierId)) {
      return;
    }

    const requestedByProductId = this.sumQuantitiesByProductId(selectedItems);
    const productIds = [...requestedByProductId.keys()].map((id) => BigInt(id));
    const stockRows = await this.prismaService.inventoryMovement.groupBy({
      by: ['productId'],
      where: { productId: { in: productIds } },
      _sum: { delta: true },
    });
    const stockByProductId = new Map(
      stockRows.map((row) => [row.productId.toString(), row._sum.delta ?? 0]),
    );

    for (const [productId, requestedQuantity] of requestedByProductId) {
      const stock = stockByProductId.get(productId) ?? 0;
      if (requestedQuantity > stock) {
        throw new BadRequestException('INSUFFICIENT_STOCK');
      }
    }
  }

  async assertStockAvailableForUpdate(
    supplierId: number,
    selectedItems: PreparedOrderItem[],
    originalItems: ExistingOrderItemQuantity[],
  ): Promise<void> {
    if (!this.isStockEnforcedSupplier(supplierId)) {
      return;
    }

    const requestedByProductId = this.sumQuantitiesByProductId(selectedItems);
    const originalByProductId =
      this.sumExistingQuantitiesByProductId(originalItems);
    const productIds = Array.from(
      new Set([...requestedByProductId.keys(), ...originalByProductId.keys()]),
    );
    const stockRows = await this.prismaService.inventoryMovement.groupBy({
      by: ['productId'],
      where: { productId: { in: productIds.map((id) => BigInt(id)) } },
      _sum: { delta: true },
    });
    const stockByProductId = new Map(
      stockRows.map((row) => [row.productId.toString(), row._sum.delta ?? 0]),
    );

    for (const [productId, requestedQuantity] of requestedByProductId) {
      const currentStock = stockByProductId.get(productId) ?? 0;
      const originalQuantity = originalByProductId.get(productId) ?? 0;
      if (requestedQuantity > currentStock + originalQuantity) {
        throw new BadRequestException('INSUFFICIENT_STOCK');
      }
    }
  }

  async createOrderInventoryMovements(
    tx: Prisma.TransactionClient,
    context: OrderStockContext,
    selectedItems: PreparedOrderItem[],
  ): Promise<void> {
    const requestedByProductId = this.sumQuantitiesByProductId(selectedItems);

    await tx.inventoryMovement.createMany({
      data: [...requestedByProductId.entries()].map(
        ([productId, quantity]) => ({
          productId: BigInt(productId),
          delta: -quantity,
          reason: 'Purchase order created',
          source: 'order',
          sourceId: String(context.orderId),
          userId: context.userId,
          restaurantId: context.restaurantId,
          occurredAt: context.occurredAt,
        }),
      ),
    });
  }

  async createOrderUpdateInventoryMovements(
    tx: Prisma.TransactionClient,
    context: OrderStockContext,
    originalItems: ExistingOrderItemQuantity[],
    selectedItems: PreparedOrderItem[],
  ): Promise<void> {
    const originalByProductId =
      this.sumExistingQuantitiesByProductId(originalItems);
    const requestedByProductId = this.sumQuantitiesByProductId(selectedItems);
    const productIds = Array.from(
      new Set([...originalByProductId.keys(), ...requestedByProductId.keys()]),
    );
    const movements = productIds
      .map((productId) => ({
        productId: BigInt(productId),
        delta:
          (originalByProductId.get(productId) ?? 0) -
          (requestedByProductId.get(productId) ?? 0),
        reason: 'Purchase order updated',
        source: 'order-update',
        sourceId: String(context.orderId),
        userId: context.userId,
        restaurantId: context.restaurantId,
        occurredAt: context.occurredAt,
      }))
      .filter((movement) => movement.delta !== 0);

    if (movements.length === 0) {
      return;
    }

    await tx.inventoryMovement.createMany({ data: movements });
  }

  private sumQuantitiesByProductId(
    items: PreparedOrderItem[],
  ): Map<string, number> {
    const quantities = new Map<string, number>();

    for (const item of items) {
      if (item.quantity <= 0) {
        continue;
      }

      const productId = item.product.id.toString();
      quantities.set(
        productId,
        (quantities.get(productId) ?? 0) + item.quantity,
      );
    }

    return quantities;
  }

  private sumExistingQuantitiesByProductId(
    items: ExistingOrderItemQuantity[],
  ): Map<string, number> {
    const quantities = new Map<string, number>();

    for (const item of items) {
      if (item.quantity <= 0) {
        continue;
      }

      const productId = item.productId.toString();
      quantities.set(
        productId,
        (quantities.get(productId) ?? 0) + item.quantity,
      );
    }

    return quantities;
  }

  private isStockEnforcedSupplier(supplierId: number): boolean {
    return STOCK_ENFORCED_SUPPLIER_IDS.has(supplierId);
  }

  isStockTrackedSupplier(supplierId: number): boolean {
    return STOCK_TRACKED_SUPPLIER_IDS.has(supplierId);
  }
}
