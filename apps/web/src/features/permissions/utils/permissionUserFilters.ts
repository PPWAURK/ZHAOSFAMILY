import type { PermissionUser } from "@/features/permissions/types/permission";

/** Sentinel value meaning "no filter applied" for a select. */
export const FILTER_ALL = "all";
/** Store filter value for users without a restaurant. */
export const UNASSIGNED_STORE_KEY = "unassigned";
/** Role filter value for users who hold no system role. */
export const NO_ROLE_FILTER = "none";
/** Default status filter: everything except rejected, removed and deleted accounts. */
export const STATUS_FILTER_ACTIVE = "active";
const HIDDEN_BY_DEFAULT_STATUSES: readonly string[] = ["rejected", "removed", "deleted"];
export const PERMISSION_USERS_PAGE_SIZE = 24;

export type PermissionUserFilters = {
  query: string;
  storeKey: string;
  jobRole: string;
  role: string;
  status: string;
};

export const EMPTY_PERMISSION_USER_FILTERS: PermissionUserFilters = {
  query: "",
  storeKey: FILTER_ALL,
  jobRole: FILTER_ALL,
  role: FILTER_ALL,
  status: STATUS_FILTER_ACTIVE,
};

export type PermissionStoreOption = {
  key: string;
  name: string | null;
  count: number;
};

export type PermissionUserFilterOptions = {
  stores: PermissionStoreOption[];
  jobRoles: string[];
  statuses: string[];
};

export type PaginatedItems<T> = {
  items: T[];
  page: number;
  pageCount: number;
  total: number;
};

export function getPermissionUserStoreKey(user: Pick<PermissionUser, "restaurant">): string {
  return user.restaurant?.id ? `store-${user.restaurant.id}` : UNASSIGNED_STORE_KEY;
}

export function parseJobRoles(jobRole: string | null | undefined): string[] {
  return `${jobRole || ""}`
    .split(",")
    .map((role) => role.trim())
    .filter(Boolean);
}

/** Lower-cases and strips accents so "élodie" matches "Elodie". */
export function normalizeSearchText(value: string | null | undefined): string {
  return `${value || ""}`.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

function matchesQuery(user: PermissionUser, query: string): boolean {
  const terms = normalizeSearchText(query).split(/\s+/).filter(Boolean);

  if (terms.length === 0) {
    return true;
  }

  const haystack = normalizeSearchText(`${user.name || ""} ${user.email || ""}`);
  return terms.every((term) => haystack.includes(term));
}

function matchesRole(user: PermissionUser, role: string): boolean {
  if (role === FILTER_ALL) {
    return true;
  }

  const userRoles = user.roles || [];
  return role === NO_ROLE_FILTER ? userRoles.length === 0 : userRoles.includes(role);
}

function matchesStatus(user: PermissionUser, status: string): boolean {
  if (status === FILTER_ALL) {
    return true;
  }

  return status === STATUS_FILTER_ACTIVE
    ? !HIDDEN_BY_DEFAULT_STATUSES.includes(user.accountStatus)
    : user.accountStatus === status;
}

function matchesFilters(user: PermissionUser, filters: PermissionUserFilters): boolean {
  return (
    (filters.storeKey === FILTER_ALL || getPermissionUserStoreKey(user) === filters.storeKey) &&
    (filters.jobRole === FILTER_ALL || parseJobRoles(user.jobRole).includes(filters.jobRole)) &&
    matchesStatus(user, filters.status) &&
    matchesRole(user, filters.role) &&
    matchesQuery(user, filters.query)
  );
}

export function filterPermissionUsers(
  users: readonly PermissionUser[],
  filters: PermissionUserFilters,
): PermissionUser[] {
  return users.filter((user) => matchesFilters(user, filters));
}

export function hasActivePermissionUserFilters(filters: PermissionUserFilters): boolean {
  return (
    filters.query.trim() !== "" ||
    filters.storeKey !== FILTER_ALL ||
    filters.jobRole !== FILTER_ALL ||
    filters.role !== FILTER_ALL ||
    filters.status !== EMPTY_PERMISSION_USER_FILTERS.status
  );
}

/** Builds the store / job role / status choices from the users actually loaded. */
export function collectPermissionUserFilterOptions(
  users: readonly PermissionUser[],
): PermissionUserFilterOptions {
  const storesByKey = new Map<string, PermissionStoreOption>();
  const jobRoles = new Set<string>();
  const statuses = new Set<string>();

  for (const user of users) {
    const key = getPermissionUserStoreKey(user);
    const current = storesByKey.get(key);
    storesByKey.set(key, {
      key,
      name: user.restaurant?.name || null,
      count: (current?.count || 0) + 1,
    });
    parseJobRoles(user.jobRole).forEach((jobRole) => jobRoles.add(jobRole));
    if (user.accountStatus) {
      statuses.add(user.accountStatus);
    }
  }

  return {
    stores: Array.from(storesByKey.values()),
    jobRoles: Array.from(jobRoles),
    statuses: Array.from(statuses),
  };
}

/**
 * Stable-sorts users so members of the same store are contiguous, keeping
 * stores in first-appearance order. Paging then never splits a store group
 * into two non-adjacent blocks on the same page.
 */
export function sortUsersByStoreGroup(users: readonly PermissionUser[]): PermissionUser[] {
  const storeOrder = new Map<string, number>();

  users.forEach((user) => {
    const key = getPermissionUserStoreKey(user);
    if (!storeOrder.has(key)) {
      storeOrder.set(key, storeOrder.size);
    }
  });

  return users
    .map((user, index) => ({ user, index }))
    .sort((left, right) => {
      const leftOrder = storeOrder.get(getPermissionUserStoreKey(left.user)) ?? 0;
      const rightOrder = storeOrder.get(getPermissionUserStoreKey(right.user)) ?? 0;
      return leftOrder - rightOrder || left.index - right.index;
    })
    .map(({ user }) => user);
}

export function paginateItems<T>(
  items: readonly T[],
  page: number,
  pageSize: number = PERMISSION_USERS_PAGE_SIZE,
): PaginatedItems<T> {
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const pageCount = Math.max(1, Math.ceil(items.length / safePageSize));
  const requestedPage = Number.isFinite(page) ? Math.floor(page) : 1;
  const safePage = Math.min(Math.max(1, requestedPage), pageCount);
  const start = (safePage - 1) * safePageSize;

  return {
    items: items.slice(start, start + safePageSize),
    page: safePage,
    pageCount,
    total: items.length,
  };
}
