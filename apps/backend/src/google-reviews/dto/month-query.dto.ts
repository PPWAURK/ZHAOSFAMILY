import { IsOptional, Matches } from 'class-validator';
import { MONTH_PATTERN } from './common';

export class MonthQueryDto {
  @IsOptional()
  @Matches(MONTH_PATTERN, { message: 'INVALID_MONTH' })
  month?: string;
}
