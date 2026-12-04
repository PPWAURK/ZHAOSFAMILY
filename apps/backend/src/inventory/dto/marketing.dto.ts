import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  MAX_CELLS_PER_SAVE,
  MAX_QUANTITY,
} from '../inventory-bureau.constants';

const MONTH_PATTERN = /^20\d{2}-(0[1-9]|1[0-2])$/;
const MAX_AMOUNT = 1_000_000;
const MAX_NAME_LENGTH = 120;
export const PRICE_MODES = ['unit', 'total'] as const;
export type PriceMode = (typeof PRICE_MODES)[number];

export class MarketingMonthQueryDto {
  @Matches(MONTH_PATTERN, { message: 'MONTH_INVALID' })
  month!: string;
}

export class MarketingYearQueryDto {
  @Type(() => Number)
  @IsInt({ message: 'YEAR_INVALID' })
  @Min(2020, { message: 'YEAR_INVALID' })
  @Max(2100, { message: 'YEAR_INVALID' })
  year!: number;
}

export class CreateMarketingItemDto {
  @Matches(MONTH_PATTERN, { message: 'MONTH_INVALID' })
  month!: string;

  @IsString()
  @IsNotEmpty({ message: 'NAME_REQUIRED' })
  @MaxLength(MAX_NAME_LENGTH)
  name!: string;
}

export class UpdateMarketingItemDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'NAME_REQUIRED' })
  @MaxLength(MAX_NAME_LENGTH)
  name?: string;

  @IsOptional()
  @IsIn(PRICE_MODES, { message: 'PRICE_MODE_INVALID' })
  priceMode?: PriceMode;

  /** Unit price or invoice total HT depending on priceMode; null clears it. */
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsNumber({ maxDecimalPlaces: 6 }, { message: 'PRICE_INVALID' })
  @Min(0, { message: 'PRICE_INVALID' })
  @Max(MAX_AMOUNT, { message: 'PRICE_INVALID' })
  price?: number | null;
}

export class MarketingQuantityInputDto {
  @IsInt({ message: 'INVALID_ITEM_ID' })
  @Min(1, { message: 'INVALID_ITEM_ID' })
  itemId!: number;

  @IsInt({ message: 'INVALID_RESTAURANT_ID' })
  @Min(1, { message: 'INVALID_RESTAURANT_ID' })
  restaurantId!: number;

  /** Absolute quantity; 0 clears the cell. */
  @IsInt({ message: 'QUANTITY_INVALID' })
  @Min(0, { message: 'QUANTITY_INVALID' })
  @Max(MAX_QUANTITY, { message: 'QUANTITY_INVALID' })
  quantity!: number;
}

export class MarketingAdFeeInputDto {
  @Matches(MONTH_PATTERN, { message: 'MONTH_INVALID' })
  month!: string;

  @IsInt({ message: 'INVALID_RESTAURANT_ID' })
  @Min(1, { message: 'INVALID_RESTAURANT_ID' })
  restaurantId!: number;

  /** Absolute amount in euros; 0 clears the cell. */
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'PRICE_INVALID' })
  @Min(0, { message: 'PRICE_INVALID' })
  @Max(MAX_AMOUNT, { message: 'PRICE_INVALID' })
  amount!: number;
}

export class SaveMarketingCellsDto {
  @ArrayMaxSize(MAX_CELLS_PER_SAVE, { message: 'TOO_MANY_CELLS' })
  @ValidateNested({ each: true })
  @Type(() => MarketingQuantityInputDto)
  quantities!: MarketingQuantityInputDto[];

  @ArrayMaxSize(MAX_CELLS_PER_SAVE, { message: 'TOO_MANY_CELLS' })
  @ValidateNested({ each: true })
  @Type(() => MarketingAdFeeInputDto)
  adFees!: MarketingAdFeeInputDto[];
}
