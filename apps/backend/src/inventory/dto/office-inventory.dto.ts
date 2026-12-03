import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  MAX_CELLS_PER_SAVE,
  MAX_QUANTITY,
  OFFICE_INVENTORY_SUPPLIER_IDS,
} from '../inventory-bureau.constants';

const SUPPLIER_IDS = [...OFFICE_INVENTORY_SUPPLIER_IDS];
const DAY_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MAX_PRICE = 1_000_000;

export class OfficeYearQueryDto {
  @Type(() => Number)
  @IsIn(SUPPLIER_IDS, { message: 'SUPPLIER_NOT_MANAGED' })
  supplierId!: number;

  @Type(() => Number)
  @IsInt({ message: 'YEAR_INVALID' })
  @Min(2020, { message: 'YEAR_INVALID' })
  @Max(2100, { message: 'YEAR_INVALID' })
  year!: number;
}

export class PurchasesQueryDto extends OfficeYearQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'INVALID_PRODUCT_ID' })
  @Min(1, { message: 'INVALID_PRODUCT_ID' })
  productId?: number;
}

export class WithdrawalCellInputDto {
  @Type(() => Number)
  @IsInt({ message: 'INVALID_PRODUCT_ID' })
  @Min(1, { message: 'INVALID_PRODUCT_ID' })
  productId!: number;

  @Type(() => Number)
  @IsInt({ message: 'INVALID_RESTAURANT_ID' })
  @Min(1, { message: 'INVALID_RESTAURANT_ID' })
  restaurantId!: number;

  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'MONTH_INVALID' })
  month!: string;

  /**
   * Absolute quantity for the editable part of the cell; 0 clears it. May be
   * negative to correct platform orders, as long as the cell total stays ≥ 0.
   */
  @Type(() => Number)
  @IsInt({ message: 'QUANTITY_INVALID' })
  @Min(-MAX_QUANTITY, { message: 'QUANTITY_INVALID' })
  @Max(MAX_QUANTITY, { message: 'QUANTITY_INVALID' })
  extra!: number;
}

export class SaveWithdrawalsDto {
  @Type(() => Number)
  @IsIn(SUPPLIER_IDS, { message: 'SUPPLIER_NOT_MANAGED' })
  supplierId!: number;

  @ArrayNotEmpty({ message: 'CELLS_REQUIRED' })
  @ArrayMaxSize(MAX_CELLS_PER_SAVE, { message: 'TOO_MANY_CELLS' })
  @ValidateNested({ each: true })
  @Type(() => WithdrawalCellInputDto)
  cells!: WithdrawalCellInputDto[];
}

export class CreatePurchaseDto {
  @Type(() => Number)
  @IsInt({ message: 'INVALID_PRODUCT_ID' })
  @Min(1, { message: 'INVALID_PRODUCT_ID' })
  productId!: number;

  @Matches(DAY_PATTERN, { message: 'OCCURRED_ON_INVALID' })
  occurredOn!: string;

  @Type(() => Number)
  @IsInt({ message: 'QUANTITY_INVALID' })
  @Min(1, { message: 'QUANTITY_INVALID' })
  @Max(MAX_QUANTITY, { message: 'QUANTITY_INVALID' })
  quantity!: number;

  /** Batch total HT, as on the supplier invoice. */
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'PRICE_INVALID' })
  @Min(0, { message: 'PRICE_INVALID' })
  @Max(MAX_PRICE, { message: 'PRICE_INVALID' })
  totalPriceHt?: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;
}

export class UpdatePurchaseDto {
  @IsOptional()
  @Matches(DAY_PATTERN, { message: 'OCCURRED_ON_INVALID' })
  occurredOn?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'QUANTITY_INVALID' })
  @Min(1, { message: 'QUANTITY_INVALID' })
  @Max(MAX_QUANTITY, { message: 'QUANTITY_INVALID' })
  quantity?: number;

  /** null clears the price. */
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'PRICE_INVALID' })
  @Min(0, { message: 'PRICE_INVALID' })
  @Max(MAX_PRICE, { message: 'PRICE_INVALID' })
  totalPriceHt?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;
}

export class CreateAdjustmentDto {
  @Type(() => Number)
  @IsInt({ message: 'INVALID_PRODUCT_ID' })
  @Min(1, { message: 'INVALID_PRODUCT_ID' })
  productId!: number;

  /** Physically counted quantity; the server books the difference. */
  @Type(() => Number)
  @IsInt({ message: 'QUANTITY_INVALID' })
  @Min(0, { message: 'QUANTITY_INVALID' })
  @Max(MAX_QUANTITY, { message: 'QUANTITY_INVALID' })
  countedQuantity!: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;
}
