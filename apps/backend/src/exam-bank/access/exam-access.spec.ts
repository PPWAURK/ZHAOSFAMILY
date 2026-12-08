import { canTakeExams } from './exam-access';

describe('canTakeExams', () => {
  it('blocks a user without any exam permission', () => {
    expect(canTakeExams([])).toBe(false);
    expect(canTakeExams(['training.material.read'])).toBe(false);
  });

  it.each([
    'exam.online.take',
    'exam.bank.manage',
    'exam.result.view',
    'exam.session.manage',
  ])('lets a user holding %s in', (permission) => {
    expect(canTakeExams(['training.material.read', permission])).toBe(true);
  });
});
