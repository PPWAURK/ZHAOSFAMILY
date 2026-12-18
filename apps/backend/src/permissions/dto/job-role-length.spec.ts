import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { JOB_ROLE_MAX_LENGTH } from '../../auth/job-roles';
import { SendEmployeeInvitationDto } from './send-employee-invitation.dto';
import { UpdateUserApprovalDto } from './update-user-approval.dto';
import { UpdateUserJobRoleDto } from './update-user-job-role.dto';

// Joined position codes that overflowed the old VARCHAR(191) column
// (production incident ZHAO-BACKEND-2).
const MANY_POSITIONS = [
  'KITCHEN_ASSISTANT',
  'KITCHEN_RICE',
  'KITCHEN_HOT_APPETIZERS',
  'KITCHEN_COLD_APPETIZERS',
  'KITCHEN_NOODLE_STATION',
  'KITCHEN_DISHWASHING',
  'FRONT_ASSISTANT',
  'FRONT_HOST',
  'FRONT_CASHIER',
  'FRONT_PACKING',
  'FRONT_VERSATILE',
  'FRONT_BEVERAGE',
].join(',');

function tooLongJobRole(): string {
  const code = 'POSITION_CODE_OF_FORTY_CHARACTERS_LONG_XX';
  const codes: string[] = [];
  while (codes.join(',').length <= JOB_ROLE_MAX_LENGTH) {
    codes.push(code);
  }
  return codes.join(',');
}

async function jobRoleErrors(
  dtoClass: new () => object,
  jobRole: string,
  extra: object = {},
): Promise<string[]> {
  const dto = plainToInstance(dtoClass, { jobRole, ...extra });
  const errors = await validate(dto);
  return errors
    .filter((error) => error.property === 'jobRole')
    .flatMap((error) => Object.values(error.constraints ?? {}));
}

describe('job role length validation', () => {
  const cases: Array<[string, new () => object, object]> = [
    ['UpdateUserJobRoleDto', UpdateUserJobRoleDto, {}],
    [
      'UpdateUserApprovalDto',
      UpdateUserApprovalDto,
      { accountStatus: 'approved' },
    ],
    [
      'SendEmployeeInvitationDto',
      SendEmployeeInvitationDto,
      { email: 'a@example.com', language: 'fr' },
    ],
  ];

  it.each(cases)(
    '%s accepts more roles than the old 191 limit',
    async (_n, dtoClass, extra) => {
      expect(MANY_POSITIONS.length).toBeGreaterThan(191);
      await expect(
        jobRoleErrors(dtoClass, MANY_POSITIONS, extra),
      ).resolves.toEqual([]);
    },
  );

  it.each(cases)(
    '%s rejects a value longer than the column with INVALID_JOB_ROLE',
    async (_n, dtoClass, extra) => {
      await expect(
        jobRoleErrors(dtoClass, tooLongJobRole(), extra),
      ).resolves.toContain('INVALID_JOB_ROLE');
    },
  );
});
