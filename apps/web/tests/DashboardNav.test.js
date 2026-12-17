import { canSeeNavEntry } from "@zhao/utils";
import { DASHBOARD_NAV } from "@/features/dashboard/constants/dashboard-copy";

function findEntry(id) {
  return DASHBOARD_NAV.flatMap((group) => group.items).find((item) => item.id === id);
}

describe("dashboard navigation: recipes", () => {
  it("lists the recipe management page", () => {
    expect(findEntry("recipes")).toMatchObject({
      href: "/dashboard/recipes",
      zh: "食谱管理",
    });
  });

  it("shows the entry to management job roles", () => {
    const entry = findEntry("recipes");

    expect(canSeeNavEntry({ jobRole: "store-manager", permissions: [] }, entry)).toBe(true);
    expect(canSeeNavEntry({ jobRole: "holding", permissions: [] }, entry)).toBe(true);
  });

  it("shows the entry to accounts holding the recipe permission", () => {
    const entry = findEntry("recipes");

    expect(
      canSeeNavEntry({ jobRole: "front-cashier", permissions: ["recipe.manage"] }, entry),
    ).toBe(true);
  });

  it("hides the entry from regular employees", () => {
    const entry = findEntry("recipes");

    expect(canSeeNavEntry({ jobRole: "front-cashier", permissions: [] }, entry)).toBe(false);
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
