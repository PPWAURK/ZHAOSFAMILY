import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { GOOGLE_REVIEW_CATEGORIES } from '../google-reviews.types';
import { DateRangeQueryDto } from './date-range-query.dto';

/** Filters shared by the review list and the insights charts above it. */
export class ReviewFilterQueryDto extends DateRangeQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'INVALID_RATING' })
  @Min(1, { message: 'INVALID_RATING' })
  @Max(5, { message: 'INVALID_RATING' })
  maxRating?: number;

  @IsOptional()
  @IsIn(['À traiter', 'Traité', 'NONE'], { message: 'INVALID_STATUS' })
  status?: string;

  @IsOptional()
  @IsIn(GOOGLE_REVIEW_CATEGORIES, { message: 'INVALID_CATEGORY' })
  category?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
