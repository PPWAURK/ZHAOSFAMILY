import {
  IsInt,
  IsNumber,
  IsOptional,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { DATE_PATTERN, STORE_ID_PATTERN, URL_MAX } from './common';

export class CreateSnapshotDto {
  @Matches(STORE_ID_PATTERN, { message: 'INVALID_STORE_ID' })
  storeId!: string;

  @Matches(DATE_PATTERN, { message: 'INVALID_DATE' })
  observedDate!: string;

  @IsInt()
  @Min(0)
  @Max(1_000_000)
  reviewTotal!: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  averageRating?: number | null;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(URL_MAX)
  evidenceUrl?: string | null;
}
