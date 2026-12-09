import { IsOptional, Matches } from 'class-validator';
import { DATE_PATTERN, STORE_ID_PATTERN } from './common';

export class DateRangeQueryDto {
  @IsOptional()
  @Matches(STORE_ID_PATTERN, { message: 'INVALID_STORE_ID' })
  storeId?: string;

  @IsOptional()
  @Matches(DATE_PATTERN, { message: 'INVALID_DATE' })
  from?: string;

  @IsOptional()
  @Matches(DATE_PATTERN, { message: 'INVALID_DATE' })
  to?: string;
}

export class StoreQueryDto {
  @IsOptional()
  @Matches(STORE_ID_PATTERN, { message: 'INVALID_STORE_ID' })
  storeId?: string;
}
