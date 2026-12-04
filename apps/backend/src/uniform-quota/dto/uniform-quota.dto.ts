import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  Matches,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

import {
  MAX_HEADCOUNT,
  MAX_PER_PERSON,
  MAX_QUOTA_MULTIPLIER,
} from '../uniform-quota.constants';

export class UniformStoreQueryDto {
  /** Order being edited, so its own pieces are not counted. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  orderId?: number;
}

export class UniformOverviewQueryDto {
  @Type(() => Number)
  @IsInt()
  year!: number;
}

export class UniformRuleItemDto {
  @IsInt()
  @Min(1)
  id!: number;

  /** null removes the limit for this kind. */
  @ValidateIf((dto: UniformRuleItemDto) => dto.perPerson !== null)
  @IsInt()
  @Min(0)
  @Max(MAX_PER_PERSON)
  perPerson!: number | null;

  @IsArray()
  @ArrayMaxSize(50)
  @Matches(/^[1-9]\d*$/, { each: true })
  productIds!: string[];
}

export class SaveUniformRulesDto {
  @IsInt()
  @Min(1)
  @Max(MAX_QUOTA_MULTIPLIER)
  quotaMultiplier!: number;

  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => UniformRuleItemDto)
  items!: UniformRuleItemDto[];
}

export class SaveUniformHeadcountDto {
  @IsInt()
  @Min(1)
  restaurantId!: number;

  /** null removes the limit for this store. */
  @ValidateIf((dto: SaveUniformHeadcountDto) => dto.headcount !== null)
  @IsInt()
  @Min(0)
  @Max(MAX_HEADCOUNT)
  headcount!: number | null;
}
