import { DASHBOARD_MORE_NAV_GROUPS } from "@/features/dashboard/dashboardCopy";

function findItem(id: string) {
  return DASHBOARD_MORE_NAV_GROUPS.flatMap((group) => group.items).find((item) => item.id === id);
}

describe("mobile menu: recipes", () => {
  it("lists the recipes entry in the menu module", () => {
    expect(findItem("recipes")?.label).toEqual({ zh: "食谱", en: "Recipes", fr: "Recettes" });
  });

  it("is available to every role, since the backend filters recipes by role", () => {
    const entry = findItem("recipes");

    expect(entry).toBeDefined();
    expect(entry).not.toHaveProperty("visibleForJobRoles");
    expect(entry).not.toHaveProperty("requiredPermission");
    expect(entry).not.toHaveProperty("visibleForPermissions");
  });
});
