import { BUILT_IN_ROLE_NAMES } from './permissions.types';

describe('BUILT_IN_ROLE_NAMES', () => {
  it('lets admins assign the exam roles from the permissions page', () => {
    expect(BUILT_IN_ROLE_NAMES).toEqual(
      expect.arrayContaining(['examiner', 'exam-candidate']),
    );
  });
});
