import { BadRequestException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { OrdersDocumentService } from './orders-document.service';
import { OrderQuantityConversionService } from './order-quantity-conversion.service';
import type { OrderDocumentItem } from './orders.types';

export type OrderProduct = {
  id: bigint;
  supplierId: number;
  isInStock: boolean;
  category: string;
  nameCn: string;
  designationFr: string | null;
  specification: string | null;
  specification2: string | null;
  specification3: string | null;
  unit: string | null;
  unit2: string | null;
  unit3: string | null;
  unitPriceHt: Prisma.Decimal | number | null;
  unitPriceHt2: Prisma.Decimal | number | null;
  unitPriceHt3: Prisma.Decimal | number | null;
  caseSize: number | null;
  caseSize2: number | null;
  caseSize3: number | null;
};

export type ProductSpecification = {
  slot: number | null;
  specification: string | null;
  unit: string | null;
  unitPrice: number;
  caseSize: number | null;
};

export type PreparedOrderItem = {
  product: OrderProduct;
  quantity: number;
  specificationSlot: number | null;
  specification: string | null;
  unit: string | null;
  unitPrice: number;
  lineTotal: number;
  caseSize: number | null;
  /** Uniform pieces above the store's yearly quota. */
  overQuota?: boolean;
};

export type OrderFileItemSnapshot = {
  nameZh: string;
  nameFr: string | null;
  specification: string | null;
  unit: string | null;
  caseSize: number | null;
  quantity: number;
  unitPriceHt: Prisma.Decimal | number;
  lineTotal: Prisma.Decimal | number;
  overQuota?: boolean;
};

const OVER_QUOTA_LABEL = '超额 Hors quota x2';

const supplierDocumentUnitAbbreviations: Record<string, string> = {
  盒: 'BTE',
  箱: 'CTN',
  瓶: 'BT',
  桶: 'BDN',
  袋: 'SAC',
  公斤: 'KG',
  千克: 'KG',
  克: 'G',
  升: 'L',
  个: 'PCS',
};

function normalizeText(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function toNumber(value: Prisma.Decimal | number | null): number {
  return value === null ? 0 : Number(value);
}

@Injectable()
export class OrderDocumentItemsService {
  constructor(
    private readonly ordersDocumentService: OrdersDocumentService,
    private readonly orderQuantityConversionService: OrderQuantityConversionService,
  ) {}

  listDocumentSpecifications(product: OrderProduct): ProductSpecification[] {
    const selectable = this.listSelectableSpecifications(product);
    const hasMultipleChoices = selectable.some((entry) => entry.slot !== 1);

    if (hasMultipleChoices) {
      return selectable;
    }

    return [
      {
        slot: normalizeText(product.specification) ? 1 : null,
        specification: normalizeText(product.specification),
        unit: normalizeText(product.unit),
        unitPrice: toNumber(product.unitPriceHt),
        caseSize: product.caseSize,
      },
    ];
  }

  resolveSelectedSpecification(
    product: OrderProduct,
    specificationSlot: number | null,
  ): ProductSpecification {
    const selectable = this.listSelectableSpecifications(product);
    const hasMultipleChoices = selectable.some((entry) => entry.slot !== 1);

    if (!hasMultipleChoices) {
      if (specificationSlot !== null && specificationSlot !== 1) {
        throw new BadRequestException('SPECIFICATION_NOT_FOUND');
      }

      return {
        slot: normalizeText(product.specification) ? 1 : null,
        specification: normalizeText(product.specification),
        unit: normalizeText(product.unit),
        unitPrice: toNumber(product.unitPriceHt),
        caseSize: product.caseSize,
      };
    }

    if (specificationSlot === null) {
      throw new BadRequestException('SPECIFICATION_SLOT_REQUIRED');
    }

    const selected = selectable.find(
      (entry) => entry.slot === specificationSlot,
    );

    if (!selected) {
      throw new BadRequestException('SPECIFICATION_NOT_FOUND');
    }

    return selected;
  }

  private listSelectableSpecifications(
    product: OrderProduct,
  ): ProductSpecification[] {
    return [
      {
        slot: 1,
        specification: normalizeText(product.specification),
        unit: normalizeText(product.unit),
        unitPrice: toNumber(product.unitPriceHt),
        caseSize: product.caseSize,
      },
      {
        slot: 2,
        specification: normalizeText(product.specification2),
        unit: normalizeText(product.unit2),
        unitPrice: toNumber(product.unitPriceHt2),
        caseSize: product.caseSize2,
      },
      {
        slot: 3,
        specification: normalizeText(product.specification3),
        unit: normalizeText(product.unit3),
        unitPrice: toNumber(product.unitPriceHt3),
        caseSize: product.caseSize3,
      },
    ].filter(
      (entry) =>
        entry.specification !== null ||
        entry.unit !== null ||
        entry.unitPrice > 0,
    );
  }

  toOrderDocumentItems(item: PreparedOrderItem): OrderDocumentItem[] {
    const nameFrRaw = this.ordersDocumentService.sanitizeLabel(
      item.product.designationFr ?? item.product.nameCn,
    );
    const nameFr =
      this.ordersDocumentService.makeFrLabel(nameFrRaw) || nameFrRaw;

    return [
      this.toSupplierDocumentItem(
        {
          nameFr,
          nameZh: this.ordersDocumentService.sanitizeLabel(item.product.nameCn),
          specification: this.documentSpecification(item),
          unit: this.ordersDocumentService.sanitizeLabel(item.unit),
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          lineTotal: item.lineTotal,
        },
        item.caseSize,
      ),
    ];
  }

  toOrderDocumentItemsFromSnapshot(
    item: OrderFileItemSnapshot,
  ): OrderDocumentItem[] {
    return [
      this.toSupplierDocumentItem(
        {
          nameZh: this.ordersDocumentService.sanitizeLabel(item.nameZh),
          nameFr: this.ordersDocumentService.sanitizeLabel(item.nameFr),
          specification: this.documentSpecification(item),
          unit: this.ordersDocumentService.sanitizeLabel(item.unit),
          quantity: item.quantity,
          unitPrice: toNumber(item.unitPriceHt),
          lineTotal: toNumber(item.lineTotal),
        },
        item.caseSize,
      ),
    ];
  }

  documentSpecification(item: {
    specification: string | null;
    overQuota?: boolean;
  }): string {
    const label = this.ordersDocumentService.sanitizeLabel(item.specification);
    if (!item.overQuota) {
      return label;
    }

    return label === '-' ? OVER_QUOTA_LABEL : `${label} ${OVER_QUOTA_LABEL}`;
  }

  private toSupplierDocumentItem(
    item: Omit<OrderDocumentItem, 'pickingQuantity'>,
    caseSize: number | null,
  ): OrderDocumentItem {
    const supplierUnit = this.getSupplierDocumentUnit(item.unit);

    if (!caseSize || item.quantity < caseSize) {
      return {
        ...item,
        unit: supplierUnit,
        pickingQuantity: `${item.quantity} ${supplierUnit}`,
      };
    }

    const convertedQuantity = this.orderQuantityConversionService.convert(
      item.quantity,
      caseSize,
    );
    const caseQuantity = convertedQuantity?.caseQuantity ?? 0;
    const remainingQuantity = convertedQuantity?.remainingQuantity ?? 0;
    const remainderLabel = remainingQuantity
      ? ` + ${remainingQuantity} ${supplierUnit}`
      : '';

    return {
      ...item,
      unit: supplierUnit,
      pickingQuantity: `${caseQuantity} CTN${remainderLabel}`,
    };
  }

  private getSupplierDocumentUnit(unit: string): string {
    const unitParts = unit
      .split('/')
      .map((part) => part.trim())
      .filter(Boolean);

    const supplierUnit = unitParts[unitParts.length - 1] || unit;

    return supplierDocumentUnitAbbreviations[supplierUnit] ?? supplierUnit;
  }
}
