import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OFFICE_INVENTORY_SUPPLIER_IDS } from './inventory-bureau.constants';
import type { OfficeProduct, OfficeStore } from './inventory-bureau.types';
import { fixMojibake } from './inventory-text';

const OFFICE_SUPPLIERS = new Set<number>(OFFICE_INVENTORY_SUPPLIER_IDS);

/** Products, stores and stock lookups shared by the office inventory tabs. */
@Injectable()
export class InventoryOfficeCatalogService {
  constructor(private readonly prismaService: PrismaService) {}

  assertOfficeSupplier(supplierId: number): void {
    if (!OFFICE_SUPPLIERS.has(supplierId)) {
      throw new BadRequestException('SUPPLIER_NOT_MANAGED');
    }
  }

  /** All products of the supplier, hidden ones included (office-only items). */
  async listProducts(supplierId: number): Promise<OfficeProduct[]> {
    this.assertOfficeSupplier(supplierId);
    const products = await this.prismaService.product.findMany({
      where: { supplierId },
      select: {
        id: true,
        reference: true,
        nameCn: true,
        designationFr: true,
        specification: true,
        unit: true,
        isActive: true,
      },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
    return products.map((p) => ({
      id: p.id.toString(),
      reference: fixMojibake(p.reference),
      nameCn: fixMojibake(p.nameCn),
      designationFr: fixMojibake(p.designationFr),
      specification: fixMojibake(p.specification),
      unit: fixMojibake(p.unit),
      isActive: p.isActive,
    }));
  }

  async listStores(): Promise<OfficeStore[]> {
    const stores = await this.prismaService.restaurant.findMany({
      select: { id: true, name: true, storeCode: true },
      orderBy: [{ storeCode: 'asc' }, { id: 'asc' }],
    });
    return stores;
  }

  /** Rejects products that do not belong to a managed supplier. */
  async assertOfficeProducts(
    productIds: string[],
    supplierId?: number,
  ): Promise<Map<string, number>> {
    const unique = [...new Set(productIds)];
    const products = await this.prismaService.product.findMany({
      where: { id: { in: unique.map((id) => BigInt(id)) } },
      select: { id: true, supplierId: true },
    });
    const supplierByProduct = new Map(
      products.map((p) => [p.id.toString(), p.supplierId]),
    );
    for (const id of unique) {
      const owner = supplierByProduct.get(id);
      if (owner === undefined) throw new NotFoundException('PRODUCT_NOT_FOUND');
      if (!OFFICE_SUPPLIERS.has(owner)) {
        throw new BadRequestException('SUPPLIER_NOT_MANAGED');
      }
      if (supplierId !== undefined && owner !== supplierId) {
        throw new BadRequestException('PRODUCT_SUPPLIER_MISMATCH');
      }
    }
    return supplierByProduct;
  }

  async assertStoresExist(restaurantIds: number[]): Promise<void> {
    const unique = [...new Set(restaurantIds)];
    const count = await this.prismaService.restaurant.count({
      where: { id: { in: unique } },
    });
    if (count !== unique.length) {
      throw new NotFoundException('RESTAURANT_NOT_FOUND');
    }
  }

  /** All-time stock per product (the figure store ordering checks). */
  async stockByProduct(productIds: string[]): Promise<Record<string, number>> {
    if (productIds.length === 0) return {};
    const rows = await this.prismaService.inventoryMovement.groupBy({
      by: ['productId'],
      where: { productId: { in: productIds.map((id) => BigInt(id)) } },
      _sum: { delta: true },
    });
    const stock: Record<string, number> = Object.fromEntries(
      productIds.map((id) => [id, 0]),
    );
    for (const row of rows) {
      stock[row.productId.toString()] = row._sum.delta ?? 0;
    }
    return stock;
  }
}
