import { canSeeNavEntry } from "@zhao/utils";
import { DASHBOARD_NAV } from "@/features/dashboard/constants/dashboard-copy";

function findEntry(id) {
  return DASHBOARD_NAV.flatMap((group) => group.items).find((item) => item.id === id);
}

describe("dashboard navigation: recipe management", () => {
  it("no longer lists the recipe management page", () => {
    expect(findEntry("recipes")).toBeUndefined();
    const hrefs = DASHBOARD_NAV.flatMap((group) => group.items).map((item) => item.href);
    expect(hrefs).not.toContain("/dashboard/recipes");
  });
});

describe("dashboard navigation: recipe cards", () => {
  const entry = () => findEntry("recipe-cards");

  it("lists the recipe card library", () => {
    expect(entry()).toMatchObject({ href: "/dashboard/recipes/cards", zh: "食谱" });
  });

  it("shows the entry to headquarters, store partners and regional managers", () => {
    expect(canSeeNavEntry({ jobRole: "holding", permissions: [] }, entry())).toBe(true);
    expect(
      canSeeNavEntry({ jobRole: "store-manager,STORE_MANAGER_PARTNER", permissions: [] }, entry()),
    ).toBe(true);
    expect(canSeeNavEntry({ jobRole: "regional-manager", permissions: [] }, entry())).toBe(true);
  });

  it("hides the entry from plain store managers and from permission holders", () => {
    expect(canSeeNavEntry({ jobRole: "store-manager", permissions: [] }, entry())).toBe(false);
    expect(canSeeNavEntry({ jobRole: "front-manager", permissions: [] }, entry())).toBe(false);
    expect(
      canSeeNavEntry(
        { jobRole: "store-manager", permissions: ["recipe.manage", "system.permission.manage"] },
        entry(),
      ),
    ).toBe(false);
  });
});
