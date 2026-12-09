import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { ReviewFilterQueryDto } from './review-filter-query.dto';

export class ListReviewsQueryDto extends ReviewFilterQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'INVALID_PAGE' })
  @Min(1, { message: 'INVALID_PAGE' })
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'INVALID_PAGE_SIZE' })
  @Min(1, { message: 'INVALID_PAGE_SIZE' })
  @Max(200, { message: 'INVALID_PAGE_SIZE' })
  pageSize?: number;
}
