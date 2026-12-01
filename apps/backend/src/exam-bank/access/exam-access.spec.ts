import { canTakeExams, type ExamAccessRule } from './exam-access';

const LOCKED: ExamAccessRule = { isRestricted: true, allowedRoleIds: [2] };

describe('canTakeExams', () => {
  it('lets everyone in when the platform is not restricted', () => {
    expect(
      canTakeExams([], [], { isRestricted: false, allowedRoleIds: [] }),
    ).toBe(true);
  });

  it('blocks a user with no exam permission and no allowed role', () => {
    expect(canTakeExams(['training.material.view'], [4], LOCKED)).toBe(false);
  });

  it('lets a user in through an allowed role', () => {
    expect(canTakeExams([], [4, 2], LOCKED)).toBe(true);
  });

  it.each(['exam.bank.manage', 'exam.result.view', 'exam.session.manage'])(
    'always lets a user holding %s in',
    (permission) => {
      expect(
        canTakeExams([permission], [], {
          isRestricted: true,
          allowedRoleIds: [],
        }),
      ).toBe(true);
    },
  );
});
