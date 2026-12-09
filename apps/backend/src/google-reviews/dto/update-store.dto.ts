import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { URL_MAX } from './common';

export class UpdateStoreDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(191)
  storeName?: string;

  @IsOptional()
  @IsInt()
  restaurantId?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  region?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(URL_MAX)
  googleMapsUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(191)
  gbpLocationId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(191)
  placeId?: string | null;

  @IsOptional()
  @IsIn(['GBP_API', 'PLACES_API', 'SCRAPER', 'MANUAL'], {
    message: 'INVALID_COLLECTION_MODE',
  })
  collectionMode?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10000)
  monthlyReviewTarget?: number | null;

  @IsOptional()
  @IsInt()
  managerUserId?: number | null;

  @IsOptional()
  @IsInt()
  reviewerUserId?: number | null;
}
