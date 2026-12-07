import { validateBlueprint, sectionQuestionCount } from './exam-blueprint';
import type { BlueprintSection, ExamBlueprint } from './exam-blueprint';

const fixed = (
  ids: number[],
  typeCounts = { single: ids.length, multiple: 0, boolean: 0 },
): BlueprintSection => ({
  titleZh: '全卷',
  titleFr: 'Examen',
  timeLimitMinutes: 60,
  typeCounts,
  items: [],
  fixedQuestionIds: ids,
});

const paper = (...sections: BlueprintSection[]): ExamBlueprint => ({
  sections,
  breakMinutes: 0,
  rules: [],
});

describe('fixed-question blueprint sections', () => {
  it('counts the hand-picked questions as the section size', () => {
    expect(sectionQuestionCount(fixed([1, 2, 3]))).toBe(3);
  });

  it('accepts a fixed section whose type counts add up', () => {
    const section = fixed([1, 2, 3], { single: 2, multiple: 1, boolean: 0 });
    expect(validateBlueprint(paper(section))).toBeNull();
  });

  it('rejects type counts that do not add up to the id list', () => {
    const section = fixed([1, 2, 3], { single: 1, multiple: 1, boolean: 0 });
    expect(validateBlueprint(paper(section))).toBe(
      'EXAM_BLUEPRINT_TYPE_MISMATCH',
    );
  });

  it('rejects a fixed section that also lists draw items', () => {
    const section: BlueprintSection = {
      ...fixed([1]),
      items: [{ materialId: 1, count: 1, difficulty: null }],
    };
    expect(validateBlueprint(paper(section))).toBe(
      'EXAM_BLUEPRINT_SECTION_EMPTY',
    );
  });

  it('rejects the same question appearing twice', () => {
    expect(validateBlueprint(paper(fixed([1, 2]), fixed([2])))).toBe(
      'EXAM_BLUEPRINT_FIXED_DUPLICATE',
    );
  });

  it('rejects mixing fixed and drawn sections', () => {
    const drawn: BlueprintSection = {
      ...fixed([9]),
      fixedQuestionIds: undefined,
      items: [{ materialId: 1, count: 1, difficulty: null }],
    };
    expect(validateBlueprint(paper(fixed([1]), drawn))).toBe(
      'EXAM_BLUEPRINT_FIXED_MIXED',
    );
  });
});
