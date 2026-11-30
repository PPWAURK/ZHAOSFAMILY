import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  MAX_MATERIAL_POSITIONS,
  TRAINING_MATERIAL_TYPES,
} from '../training.types';

export class UpdateTrainingMaterialDto {
  @IsOptional()
  @IsString({ message: 'INVALID_TRAINING_POSITION' })
  @Length(1, 40, { message: 'INVALID_TRAINING_POSITION' })
  @Matches(/^[A-Z0-9_]+$/, { message: 'INVALID_TRAINING_POSITION' })
  positionId?: string;

  @IsOptional()
  @IsArray({ message: 'INVALID_TRAINING_POSITION' })
  @ArrayNotEmpty({ message: 'INVALID_TRAINING_POSITION' })
  @ArrayMaxSize(MAX_MATERIAL_POSITIONS, {
    message: 'INVALID_TRAINING_POSITION',
  })
  @ArrayUnique(undefined, { message: 'INVALID_TRAINING_POSITION' })
  @IsString({ each: true, message: 'INVALID_TRAINING_POSITION' })
  @Length(1, 40, { each: true, message: 'INVALID_TRAINING_POSITION' })
  @Matches(/^[A-Z0-9_]+$/, { each: true, message: 'INVALID_TRAINING_POSITION' })
  positionIds?: string[];

  @IsOptional()
  @IsIn(TRAINING_MATERIAL_TYPES, { message: 'INVALID_TRAINING_MATERIAL_TYPE' })
  type?: string;

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean({ message: 'INVALID_TRAINING_REQUIRED_FLAG' })
  isRequired?: boolean;

  @IsOptional()
  @IsBoolean({ message: 'INVALID_TRAINING_PRINTABLE_FLAG' })
  isPrintable?: boolean;

  @IsOptional()
  @IsString({ message: 'TRAINING_MATERIAL_TITLE_REQUIRED' })
  @Length(1, 255, { message: 'TRAINING_MATERIAL_TITLE_INVALID_LENGTH' })
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
