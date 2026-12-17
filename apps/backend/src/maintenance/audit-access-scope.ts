import { PrismaClient } from '@prisma/client';
import { parseJobRoles, splitJobRoles } from '../auth/access-scope';
import { JOB_ROLE_VALUES } from '../auth/job-roles';

/**
 * Read-only audit of job roles, roles and managed stores. It only runs SELECT
 * queries; nothing is written. Run it against a database to see who would be
 * affected before changing how access scope is decided.
 */

const MANAGE_PERMISSION = 'system.permission.manage';
const ACTIVE_STATUS = 'approved';
const CANONICAL = new Set<string>(JOB_ROLE_VALUES);

type AuditUser = {
  id: number;
  name: string;
  restaurantId: number;
  jobRole: string | null;
  roles: string[];
  permissions: string[];
  managedCount: number;
};

function describe(user: AuditUser): string {
  const roles = user.roles.join('+') || '-';

  return `#${user.id} ${user.name} | store ${user.restaurantId} | job "${user.jobRole ?? ''}" | roles ${roles}`;
}

function printSection(title: string, lines: string[]): void {
  process.stdout.write(`\n== ${title} (${lines.length}) ==\n`);
  for (const line of lines.slice(0, 200)) {
    process.stdout.write(`  ${line}\n`);
  }
  if (lines.length > 200) {
    process.stdout.write(`  ... ${lines.length - 200} more\n`);
  }
}

function classifyToken(token: string): string {
  if (CANONICAL.has(token)) {
    return 'canonical';
  }
  const lowered = token.trim().toLowerCase();
  if (CANONICAL.has(lowered)) {
    return 'canonical-but-case/space';
  }
  if (parseJobRoles(lowered).some((role) => CANONICAL.has(role))) {
    return 'legacy-alias';
  }

  return 'other(position-code-or-unknown)';
}

// Raw split on purpose: the audit must show stored spellings and case.
function splitRawJobRoles(jobRole: string | null | undefined): string[] {
  return `${jobRole ?? ''}`
    .split(',')
    .map((role) => role.trim())
    .filter(Boolean);
}

function jobRoleBreakdown(users: AuditUser[]): string[] {
  const counts = new Map<string, number>();
  for (const user of users) {
    for (const token of splitRawJobRoles(user.jobRole)) {
      counts.set(token, (counts.get(token) ?? 0) + 1);
    }
  }

  return [...counts.entries()]
    .sort((left, right) => right[1] - left[1])
    .map(([token, count]) => `${count}x "${token}" -> ${classifyToken(token)}`);
}

async function loadUsers(prisma: PrismaClient): Promise<AuditUser[]> {
  const [rows, managed] = await Promise.all([
    prisma.user.findMany({
      where: { accountStatus: ACTIVE_STATUS },
      select: {
        id: true,
        name: true,
        restaurantId: true,
        jobRole: true,
        userRoles: {
          select: {
            role: {
              select: {
                name: true,
                rolePermissions: {
                  select: { permission: { select: { key: true } } },
                },
              },
            },
          },
        },
      },
      orderBy: { id: 'asc' },
    }),
    prisma.legacyUserManagedRestaurant.groupBy({
      by: ['userId'],
      _count: { _all: true },
    }),
  ]);
  const managedByUser = new Map(
    managed.map((row) => [row.userId, row._count._all]),
  );

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    restaurantId: row.restaurantId,
    jobRole: row.jobRole,
    roles: row.userRoles.map((link) => link.role.name),
    permissions: row.userRoles.flatMap((link) =>
      link.role.rolePermissions.map((item) => item.permission.key),
    ),
    managedCount: managedByUser.get(row.id) ?? 0,
  }));
}

function hasExact(user: AuditUser, role: string): boolean {
  return splitRawJobRoles(user.jobRole).includes(role);
}

function runChecks(users: AuditUser[]): void {
  printSection('Job role values in use', jobRoleBreakdown(users));

  printSection(
    `Have ${MANAGE_PERMISSION} but no exact "holding" job role (orders/recipes/permissions treat them as holding today)`,
    users
      .filter(
        (user) =>
          user.permissions.includes(MANAGE_PERMISSION) &&
          !hasExact(user, 'holding'),
      )
      .map(describe),
  );

  printSection(
    'Holding written differently (case/space/alias): exact match misses them, lowercase match would not',
    users
      .filter(
        (user) =>
          !hasExact(user, 'holding') &&
          splitJobRoles(user.jobRole).includes('holding'),
      )
      .map(describe),
  );

  printSection(
    'Holding mixed with other roles (training treats whole value only, orders treat any token)',
    users
      .filter(
        (user) =>
          hasExact(user, 'holding') &&
          splitRawJobRoles(user.jobRole).length > 1,
      )
      .map(describe),
  );

  printSection(
    'Regional manager (any spelling) with no managed stores',
    users
      .filter(
        (user) =>
          parseJobRoles(user.jobRole).includes('regional-manager') &&
          user.managedCount === 0,
      )
      .map(describe),
  );

  printSection(
    'Regional manager written differently: exact "regional-manager" misses them',
    users
      .filter(
        (user) =>
          !hasExact(user, 'regional-manager') &&
          parseJobRoles(user.jobRole).includes('regional-manager'),
      )
      .map(describe),
  );

  printSection(
    'Have managed stores but are not regional managers',
    users
      .filter(
        (user) =>
          user.managedCount > 0 &&
          !parseJobRoles(user.jobRole).includes('regional-manager'),
      )
      .map((user) => `${describe(user)} | managed ${user.managedCount}`),
  );

  printSection(
    'Store manager job role without a "store-manager" RBAC role',
    users
      .filter(
        (user) =>
          parseJobRoles(user.jobRole).includes('store-manager') &&
          !user.roles.includes('store-manager'),
      )
      .map(describe),
  );

  printSection(
    'Active users with no job role',
    users.filter((user) => !user.jobRole?.trim()).map(describe),
  );

  const legacyAbc = users.filter((user) =>
    user.permissions.some((key) => key.startsWith('abc.score.')),
  );
  printSection('Users holding a legacy abc.score.* permission', [
    ...legacyAbc.map(describe),
  ]);
}

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL must be set for the access scope audit');
  }

  const prisma = new PrismaClient();

  try {
    const users = await loadUsers(prisma);
    process.stdout.write(`Active (${ACTIVE_STATUS}) users: ${users.length}\n`);
    runChecks(users);
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch((error: unknown) => {
  process.stderr.write(
    `Access scope audit failed: ${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exitCode = 1;
});
