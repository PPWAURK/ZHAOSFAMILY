import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  Min,
} from 'class-validator';

const MAX_ROLES = 50;

export class UpdateExamAccessDto {
  @IsBoolean({ message: 'EXAM_ACCESS_INVALID' })
  isRestricted!: boolean;

  @IsArray({ message: 'EXAM_ACCESS_INVALID' })
  @ArrayMaxSize(MAX_ROLES, { message: 'EXAM_ACCESS_INVALID' })
  @ArrayUnique({ message: 'EXAM_ACCESS_INVALID' })
  @IsInt({ each: true, message: 'EXAM_ACCESS_INVALID' })
  @Min(1, { each: true, message: 'EXAM_ACCESS_INVALID' })
  allowedRoleIds!: number[];
}
