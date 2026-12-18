import { Matches, MaxLength } from 'class-validator';
import {
  JOB_ROLE_ASSIGNMENT_PATTERN,
  JOB_ROLE_MAX_LENGTH,
} from '../../auth/job-roles';

export class UpdateUserJobRoleDto {
  @MaxLength(JOB_ROLE_MAX_LENGTH, { message: 'INVALID_JOB_ROLE' })
  @Matches(JOB_ROLE_ASSIGNMENT_PATTERN, { message: 'INVALID_JOB_ROLE' })
  jobRole!: string;
}
