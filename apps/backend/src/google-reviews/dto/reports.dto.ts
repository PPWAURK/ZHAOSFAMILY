import { IsIn, IsOptional, Matches } from 'class-validator';
import { MONTH_PATTERN, STORE_ID_PATTERN } from './common';

const STATUSES = ['DRAFT', 'REVIEW', 'APPROVED', 'REJECTED'] as const;

export class ListReportsQueryDto {
  @IsOptional()
  @Matches(MONTH_PATTERN, { message: 'INVALID_MONTH' })
  month?: string;

  @IsOptional()
  @Matches(STORE_ID_PATTERN, { message: 'INVALID_STORE_ID' })
  storeId?: string;

  @IsOptional()
  @IsIn(STATUSES, { message: 'INVALID_STATUS' })
  status?: string;
}

export class ReviewReportDto {
  @IsIn(['REVIEW', 'APPROVED', 'REJECTED'], { message: 'INVALID_STATUS' })
  status!: 'REVIEW' | 'APPROVED' | 'REJECTED';
}
