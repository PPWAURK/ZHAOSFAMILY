import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { NOTE_MAX } from './common';

export class UpdateMetricDto {
  @IsOptional()
  @IsString()
  @MaxLength(NOTE_MAX)
  anomalyNote!: string | null;
}

export class UpdateScorecardDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  caseCount?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(NOTE_MAX)
  scoreNote?: string | null;
}
