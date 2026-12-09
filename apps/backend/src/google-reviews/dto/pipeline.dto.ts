import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

const OPERATORS = [
  'is',
  'contains',
  'isEmpty',
  'isNotEmpty',
  'isGreater',
  'isGreaterEqual',
  'isLess',
  'isLessEqual',
] as const;
const MAX_BATCH = 500;

export class PipelineConditionDto {
  @IsString()
  field_name!: string;

  @IsIn(OPERATORS)
  operator!: string;

  @IsOptional()
  @IsArray()
  value?: unknown[];
}

export class PipelineFilterDto {
  @IsOptional()
  @IsIn(['and'])
  conjunction?: 'and';

  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => PipelineConditionDto)
  conditions!: PipelineConditionDto[];
}

export class PipelineSearchDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => PipelineFilterDto)
  filter?: PipelineFilterDto;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  field_names?: string[];
}

export class PipelineCreateRecordDto {
  @IsObject()
  fields!: Record<string, unknown>;
}

export class PipelineUpdateRecordDto {
  @IsString()
  record_id!: string;

  @IsObject()
  fields!: Record<string, unknown>;
}

export class PipelineBatchCreateDto {
  @IsArray()
  @ArrayMaxSize(MAX_BATCH)
  @ValidateNested({ each: true })
  @Type(() => PipelineCreateRecordDto)
  records!: PipelineCreateRecordDto[];
}

export class PipelineBatchUpdateDto {
  @IsArray()
  @ArrayMaxSize(MAX_BATCH)
  @ValidateNested({ each: true })
  @Type(() => PipelineUpdateRecordDto)
  records!: PipelineUpdateRecordDto[];
}
