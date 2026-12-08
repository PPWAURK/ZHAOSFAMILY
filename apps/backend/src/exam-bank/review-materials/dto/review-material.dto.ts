import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateReviewMaterialDto {
  /** Defaults to the uploaded file name without its extension. */
  @IsOptional()
  @IsString({ message: 'REVIEW_TITLE_REQUIRED' })
  @MaxLength(200, { message: 'REVIEW_TITLE_TOO_LONG' })
  title?: string;

  @IsOptional()
  @IsString({ message: 'REVIEW_DESCRIPTION_INVALID' })
  @MaxLength(1000, { message: 'REVIEW_DESCRIPTION_TOO_LONG' })
  description?: string;
}

export class UpdateReviewMaterialDto {
  @IsOptional()
  @IsString({ message: 'REVIEW_TITLE_REQUIRED' })
  @IsNotEmpty({ message: 'REVIEW_TITLE_REQUIRED' })
  @MaxLength(200, { message: 'REVIEW_TITLE_TOO_LONG' })
  title?: string;

  /** null clears the description (IsOptional skips validation for null). */
  @IsOptional()
  @IsString({ message: 'REVIEW_DESCRIPTION_INVALID' })
  @MaxLength(1000, { message: 'REVIEW_DESCRIPTION_TOO_LONG' })
  description?: string | null;
}
