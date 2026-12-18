import { IsEmail, IsIn, Matches, MaxLength } from 'class-validator';
import {
  JOB_ROLE_ASSIGNMENT_PATTERN,
  JOB_ROLE_MAX_LENGTH,
} from '../../auth/job-roles';

export class SendEmployeeInvitationDto {
  @IsEmail({}, { message: 'INVALID_INVITATION_EMAIL' })
  email!: string;

  @MaxLength(JOB_ROLE_MAX_LENGTH, { message: 'INVALID_JOB_ROLE' })
  @Matches(JOB_ROLE_ASSIGNMENT_PATTERN, { message: 'INVALID_JOB_ROLE' })
  jobRole!: string;

  @IsIn(['zh', 'en', 'fr'], { message: 'INVALID_LANGUAGE' })
  language!: 'zh' | 'en' | 'fr';
}
