import { JOB_ROLE_VALUES } from './job-roles';

const HOLDING_JOB_ROLE = 'holding';
const REGIONAL_MANAGER_JOB_ROLE = 'regional-manager';
const STORE_MANAGER_PARTNER_JOB_ROLE = 'store-manager-partner';

// Legacy spellings found in stored job roles, mapped to canonical slugs.
const JOB_ROLE_ALIASES: Readonly<Record<string, string>> = {
  rm: REGIONAL_MANAGER_JOB_ROLE,
  sm: 'store-manager',
  store_manager_partner: STORE_MANAGER_PARTNER_JOB_ROLE,
};

// Training position codes stored as job roles (FRONT_SERVER, KITCHEN_RICE...).
const POSITION_CODE_PATTERN = /^(front|kitchen)_[a-z_]+$/;
const EXTRA_STORE_LEVEL_ROLES: ReadonlySet<string> = new Set([
  'all-rounder',
  STORE_MANAGER_PARTNER_JOB_ROLE,
]);

const KNOWN_JOB_ROLES: ReadonlySet<string> = new Set(JOB_ROLE_VALUES);

function isStoreLevelRole(role: string): boolean {
  return (
    KNOWN_JOB_ROLES.has(role) ||
    EXTRA_STORE_LEVEL_ROLES.has(role) ||
    POSITION_CODE_PATTERN.test(role)
  );
}

export type StoreScope =
  | { kind: 'all' }
  | { kind: 'stores'; restaurantIds: readonly number[] }
  | { kind: 'none' };

export interface StoreScopeInput {
  jobRole: string | null | undefined;
  restaurantId: number;
  /** Restaurants the user manages beyond their own (regional managers). */
  managedRestaurantIds: readonly number[];
}

/**
 * Splits a stored job role value into trimmed, lowercased, de-duplicated
 * values without translating legacy aliases. Use parseJobRoles unless a
 * module must keep treating aliases such as "rm" as unrecognised.
 */
export function splitJobRoles(jobRole: string | null | undefined): string[] {
  const roles = `${jobRole ?? ''}`
    .split(',')
    .map((role) => role.trim().toLowerCase())
    .filter(Boolean);

  return [...new Set(roles)];
}

/**
 * Like splitJobRoles, but maps known legacy aliases to canonical slugs.
 * Unknown values are kept so callers can tell them apart.
 */
export function parseJobRoles(jobRole: string | null | undefined): string[] {
  return [
    ...new Set(
      splitJobRoles(jobRole).map((role) => JOB_ROLE_ALIASES[role] ?? role),
    ),
  ];
}

export function isHolding(jobRole: string | null | undefined): boolean {
  return parseJobRoles(jobRole).includes(HOLDING_JOB_ROLE);
}

export function isRegionalManager(jobRole: string | null | undefined): boolean {
  return parseJobRoles(jobRole).includes(REGIONAL_MANAGER_JOB_ROLE);
}

/**
 * Which stores a user may see, derived only from job role and the managed
 * stores list. Permission keys and RBAC roles are deliberately ignored.
 * Several job roles resolve to the widest scope; unrecognised ones grant
 * nothing.
 */
export function resolveStoreScope(input: StoreScopeInput): StoreScope {
  const roles = parseJobRoles(input.jobRole).filter(isStoreLevelRole);

  if (roles.includes(HOLDING_JOB_ROLE)) {
    return { kind: 'all' };
  }

  if (roles.length === 0) {
    return { kind: 'none' };
  }

  // Only regional managers get their managed stores. Store manager partners
  // stay pinned to their own store.
  if (roles.includes(REGIONAL_MANAGER_JOB_ROLE)) {
    return {
      kind: 'stores',
      restaurantIds: [
        ...new Set([input.restaurantId, ...input.managedRestaurantIds]),
      ],
    };
  }

  return { kind: 'stores', restaurantIds: [input.restaurantId] };
}
