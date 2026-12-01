import { toggleRole } from "../src/features/exams/utils/accessRoles";

describe("toggleRole", () => {
  it("adds a role that is not selected", () => {
    expect(toggleRole([1], 2)).toEqual([1, 2]);
  });

  it("removes a role that is selected", () => {
    expect(toggleRole([1, 2], 1)).toEqual([2]);
  });

  it("does not change the original list", () => {
    const ids = [1];
    toggleRole(ids, 2);
    expect(ids).toEqual([1]);
  });
});
