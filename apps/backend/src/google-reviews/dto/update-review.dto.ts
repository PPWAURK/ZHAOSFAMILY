import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { GOOGLE_REVIEW_CATEGORIES } from '../google-reviews.types';
import { NOTE_MAX } from './common';

export class UpdateReviewDto {
  @IsOptional()
  @IsIn(['À traiter', 'Traité', null], { message: 'INVALID_STATUS' })
  status?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(NOTE_MAX)
  managerNote?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  product?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @IsIn(GOOGLE_REVIEW_CATEGORIES, { each: true, message: 'INVALID_CATEGORY' })
  reviewerCategories?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(NOTE_MAX)
  feedbackNote?: string | null;
}
