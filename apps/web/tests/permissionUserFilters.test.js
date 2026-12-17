import {
  EMPTY_PERMISSION_USER_FILTERS,
  NO_ROLE_FILTER,
  UNASSIGNED_STORE_KEY,
  collectPermissionUserFilterOptions,
  filterPermissionUsers,
  FILTER_ALL,
  hasActivePermissionUserFilters,
  normalizeSearchText,
  paginateItems,
  sortUsersByStoreGroup,
} from "@/features/permissions/utils/permissionUserFilters";

const STORE_A = { id: 1, name: "Store A" };
const STORE_B = { id: 2, name: "Store B" };

function makeUser(overrides) {
  return {
    id: 0,
    name: "",
    email: "",
    accountStatus: "approved",
    jobRole: null,
    restaurant: null,
    managedRestaurants: [],
    roles: [],
    permissions: [],
    ...overrides,
  };
}

const USERS = [
  makeUser({
    id: 1,
    name: "Élodie Martin",
    email: "elodie@zhao.fr",
    jobRole: "front-server",
    restaurant: STORE_A,
  }),
  makeUser({
    id: 2,
    name: "王小明",
    email: "wang@zhao.fr",
    jobRole: "store-manager,front-manager",
    restaurant: STORE_B,
    roles: ["store-manager"],
  }),
  makeUser({
    id: 3,
    name: "Paul Durand",
    email: "paul@zhao.fr",
    accountStatus: "pending",
    jobRole: "holding",
    roles: ["super-admin", "training-admin"],
  }),
  makeUser({
    id: 4,
    name: "Lina",
    email: "lina@zhao.fr",
    jobRole: "back-rice",
    restaurant: STORE_A,
    roles: null,
  }),
];

function filtersWith(overrides) {
  return { ...EMPTY_PERMISSION_USER_FILTERS, ...overrides };
}

function ids(users) {
  return users.map((user) => user.id);
}

describe("normalizeSearchText", () => {
  test("lower-cases and strips accents", () => {
    expect(normalizeSearchText("  ÉLODIE ")).toBe("elodie");
  });

  test("returns an empty string for null input", () => {
    expect(normalizeSearchText(null)).toBe("");
  });
});

describe("filterPermissionUsers", () => {
  test("returns every user when no filter is set", () => {
    expect(ids(filterPermissionUsers(USERS, EMPTY_PERMISSION_USER_FILTERS))).toEqual([1, 2, 3, 4]);
  });

  test("matches the name ignoring case and accents", () => {
    expect(ids(filterPermissionUsers(USERS, filtersWith({ query: "elodie" })))).toEqual([1]);
  });

  test("matches a partial email", () => {
    expect(ids(filterPermissionUsers(USERS, filtersWith({ query: "PAUL@" })))).toEqual([3]);
  });

  test("matches Chinese names", () => {
    expect(ids(filterPermissionUsers(USERS, filtersWith({ query: "小明" })))).toEqual([2]);
  });

  test("requires every search term to match", () => {
    expect(ids(filterPermissionUsers(USERS, filtersWith({ query: "paul zhao" })))).toEqual([3]);
    expect(ids(filterPermissionUsers(USERS, filtersWith({ query: "paul lina" })))).toEqual([]);
  });

  test("filters by store, including the unassigned bucket", () => {
    expect(ids(filterPermissionUsers(USERS, filtersWith({ storeKey: "store-1" })))).toEqual([1, 4]);
    expect(
      ids(filterPermissionUsers(USERS, filtersWith({ storeKey: UNASSIGNED_STORE_KEY }))),
    ).toEqual([3]);
  });

  test("filters by one of several comma-separated job roles", () => {
    expect(ids(filterPermissionUsers(USERS, filtersWith({ jobRole: "front-manager" })))).toEqual([
      2,
    ]);
  });

  test("filters by system role and by missing role", () => {
    expect(ids(filterPermissionUsers(USERS, filtersWith({ role: "training-admin" })))).toEqual([3]);
    expect(ids(filterPermissionUsers(USERS, filtersWith({ role: NO_ROLE_FILTER })))).toEqual([
      1, 4,
    ]);
  });

  test("filters by account status", () => {
    expect(ids(filterPermissionUsers(USERS, filtersWith({ status: "pending" })))).toEqual([3]);
  });

  test("combines filters with AND", () => {
    const filters = filtersWith({ storeKey: "store-1", role: NO_ROLE_FILTER, query: "lina" });
    expect(ids(filterPermissionUsers(USERS, filters))).toEqual([4]);
  });

  test("does not mutate the input list", () => {
    const snapshot = [...USERS];
    filterPermissionUsers(USERS, filtersWith({ query: "paul" }));
    expect(USERS).toEqual(snapshot);
  });
});

describe("default status filter", () => {
  const withInactive = [
    ...USERS,
    makeUser({ id: 5, name: "Gone", accountStatus: "removed" }),
    makeUser({ id: 6, name: "Erased", accountStatus: "deleted" }),
    makeUser({ id: 7, name: "Refused", accountStatus: "rejected" }),
  ];

  test("hides rejected, removed and deleted accounts by default", () => {
    expect(ids(filterPermissionUsers(withInactive, EMPTY_PERMISSION_USER_FILTERS))).toEqual([
      1, 2, 3, 4,
    ]);
  });

  test("shows everything when the status filter is all", () => {
    expect(ids(filterPermissionUsers(withInactive, filtersWith({ status: FILTER_ALL })))).toEqual([
      1, 2, 3, 4, 5, 6, 7,
    ]);
  });

  test("can target a hidden status explicitly", () => {
    expect(ids(filterPermissionUsers(withInactive, filtersWith({ status: "removed" })))).toEqual([
      5,
    ]);
  });

  test("counts the default as inactive filter but 'all' as active", () => {
    expect(hasActivePermissionUserFilters(EMPTY_PERMISSION_USER_FILTERS)).toBe(false);
    expect(hasActivePermissionUserFilters(filtersWith({ status: FILTER_ALL }))).toBe(true);
  });
});

describe("hasActivePermissionUserFilters", () => {
  test("is false for the empty filters and whitespace-only query", () => {
    expect(hasActivePermissionUserFilters(EMPTY_PERMISSION_USER_FILTERS)).toBe(false);
    expect(hasActivePermissionUserFilters(filtersWith({ query: "   " }))).toBe(false);
  });

  test("is true when any filter is set", () => {
    expect(hasActivePermissionUserFilters(filtersWith({ status: "pending" }))).toBe(true);
    expect(hasActivePermissionUserFilters(filtersWith({ query: "a" }))).toBe(true);
  });
});

describe("collectPermissionUserFilterOptions", () => {
  test("lists stores with counts, unique job roles and statuses", () => {
    const options = collectPermissionUserFilterOptions(USERS);

    expect(options.stores).toEqual([
      { key: "store-1", name: "Store A", count: 2 },
      { key: "store-2", name: "Store B", count: 1 },
      { key: UNASSIGNED_STORE_KEY, name: null, count: 1 },
    ]);
    expect(options.jobRoles).toEqual([
      "front-server",
      "store-manager",
      "front-manager",
      "holding",
      "back-rice",
    ]);
    expect(options.statuses).toEqual(["approved", "pending"]);
  });
});

describe("sortUsersByStoreGroup", () => {
  test("keeps store members contiguous in first-appearance order", () => {
    expect(ids(sortUsersByStoreGroup(USERS))).toEqual([1, 4, 2, 3]);
  });
});

describe("paginateItems", () => {
  const items = Array.from({ length: 50 }, (_, index) => index + 1);

  test("returns the requested page slice", () => {
    const result = paginateItems(items, 2, 20);
    expect(result.items[0]).toBe(21);
    expect(result.items).toHaveLength(20);
    expect(result).toMatchObject({ page: 2, pageCount: 3, total: 50 });
  });

  test("clamps out-of-range pages", () => {
    expect(paginateItems(items, 9, 20).page).toBe(3);
    expect(paginateItems(items, 0, 20).page).toBe(1);
    expect(paginateItems(items, Number.NaN, 20).page).toBe(1);
  });

  test("returns one empty page for an empty list", () => {
    expect(paginateItems([], 1, 20)).toEqual({ items: [], page: 1, pageCount: 1, total: 0 });
  });
});
