const { PrismaClient } = require('@prisma/client');

const { PERMISSIONS, ROLES } = require('./seed-data/permissions');
const {
  TRAINING_POSITIONS,
  TRAINING_JOB_ROLE_POSITIONS,
} = require('./seed-data/training-positions');
const { TRAINING_BADGES } = require('./seed-data/training-badges');
const { SAMPLE_QUIZ_QUESTIONS } = require('./seed-data/sample-quiz');
const prisma = new PrismaClient();

const HOLDING_RESTAURANT = {
  storeCode: 0,
  name: 'ZHAO Groupe',
  address: '169 avenue de Choisy 75013',
  photoObjectKey: null,
};
const LOCAL_SUPER_ADMIN_EMAIL = 'admin@zhao-family.local';

async function upsertPermissions() {
  for (const permission of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { key: permission.key },
      update: { description: permission.description },
      create: permission,
    });
  }
}

async function upsertRoles() {
  for (const role of ROLES) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: { description: role.description },
      create: {
        name: role.name,
        description: role.description,
      },
    });
  }
}

async function replaceRolePermissions() {
  for (const roleConfig of ROLES) {
    const role = await prisma.role.findUniqueOrThrow({
      where: { name: roleConfig.name },
      select: { id: true },
    });
    const permissions = await prisma.permission.findMany({
      where: {
        key: {
          in: roleConfig.permissions,
        },
      },
      select: { id: true },
    });

    await prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({
        where: { roleId: role.id },
      });

      if (permissions.length === 0) {
        return;
      }

      await tx.rolePermission.createMany({
        data: permissions.map((permission) => ({
          roleId: role.id,
          permissionId: permission.id,
        })),
      });
    });
  }
}

async function upsertTrainingPositions() {
  for (const position of TRAINING_POSITIONS) {
    await prisma.trainingPosition.upsert({
      where: { code: position.code },
      update: {
        nameZh: position.nameZh,
        nameEn: position.nameEn,
        nameFr: position.nameFr,
        parentCode: position.parentCode,
        isActive: true,
        sortOrder: position.sortOrder,
      },
      create: {
        ...position,
        isActive: true,
      },
    });
  }
}

async function upsertJobRolePositions() {
  for (const mapping of TRAINING_JOB_ROLE_POSITIONS) {
    await prisma.trainingJobRolePosition.upsert({
      where: { jobRole: mapping.jobRole },
      update: {
        positionCode: mapping.positionCode,
        includeDescendants: mapping.includeDescendants,
        grantsAllPositions: mapping.grantsAllPositions,
      },
      create: mapping,
    });
  }
}

async function upsertTrainingBadges() {
  for (const badge of TRAINING_BADGES) {
    await prisma.trainingBadge.upsert({
      where: { code: badge.code },
      update: {
        nameZh: badge.nameZh,
        nameEn: badge.nameEn,
        nameFr: badge.nameFr,
        descriptionZh: badge.descriptionZh,
        descriptionEn: badge.descriptionEn,
        descriptionFr: badge.descriptionFr,
        track: badge.track,
        rarity: badge.rarity,
        level: badge.level,
        iconType: badge.iconType,
        requiredScore: badge.requiredScore,
        requiredCompletionRate: badge.requiredCompletionRate,
        isActive: badge.isActive,
        sortOrder: badge.sortOrder,
      },
      create: badge,
    });
  }
}

// Attaches a demo quiz to the first required "ALL" material that has none, so
// the mobile quiz flow can be exercised once at least one material exists.
async function seedSampleQuiz() {
  const material = await prisma.trainingMaterial.findFirst({
    where: { positionId: 'ALL', isRequired: true, quiz: { is: null } },
    orderBy: { id: 'asc' },
    select: { id: true, title: true },
  });

  if (!material) {
    console.log(
      '[seed] no eligible ALL material without a quiz; sample quiz skipped',
    );
    return;
  }

  const quiz = await prisma.trainingQuiz.create({
    data: {
      materialId: material.id,
      passingScore: 80,
      maxAttempts: null,
      questions: { create: SAMPLE_QUIZ_QUESTIONS },
    },
  });

  console.log(
    `[seed] attached sample quiz ${quiz.id} to material ${material.id} ("${material.title}")`,
  );
}

async function upsertHoldingRestaurant() {
  const existing = await prisma.restaurant.findUnique({
    where: { name: HOLDING_RESTAURANT.name },
    select: { id: true },
  });

  if (existing) {
    return existing;
  }

  // Only bootstrap the synthetic holding store on a fresh/empty database.
  // On an already-populated DB the real HQ restaurant already exists, so
  // creating "ZHAO Holding" here would just add an orphan row.
  const restaurantCount = await prisma.restaurant.count();

  if (restaurantCount > 0) {
    return null;
  }

  return prisma.restaurant.create({
    data: {
      ...HOLDING_RESTAURANT,
      updatedAt: new Date(),
    },
    select: { id: true },
  });
}

async function assignSuperAdminRole() {
  const superAdminEmail = (
    process.env.SUPER_ADMIN_EMAIL || LOCAL_SUPER_ADMIN_EMAIL
  )
    .trim()
    .toLowerCase();

  if (!superAdminEmail) {
    return;
  }

  const [user, role, holdingRestaurant] = await Promise.all([
    prisma.user.findUnique({
      where: { email: superAdminEmail },
      select: { id: true },
    }),
    prisma.role.findUnique({
      where: { name: 'super-admin' },
      select: { id: true },
    }),
    upsertHoldingRestaurant(),
  ]);

  if (!user || !role) {
    return;
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: {
        ...(holdingRestaurant ? { restaurantId: holdingRestaurant.id } : {}),
        jobRole: 'holding',
      },
    }),
    prisma.userRole.upsert({
      where: {
        userId_roleId: {
          userId: user.id,
          roleId: role.id,
        },
      },
      update: {},
      create: {
        userId: user.id,
        roleId: role.id,
      },
    }),
  ]);
}

async function removeSuperAdminRoleFromStoreUsers() {
  const superAdminRole = await prisma.role.findUnique({
    where: { name: 'super-admin' },
    select: { id: true },
  });

  if (!superAdminRole) {
    return;
  }

  const users = await prisma.user.findMany({
    where: {
      jobRole: {
        not: 'holding',
      },
      userRoles: {
        some: {
          roleId: superAdminRole.id,
        },
      },
    },
    select: {
      id: true,
    },
  });

  if (users.length === 0) {
    return;
  }

  await prisma.userRole.deleteMany({
    where: {
      roleId: superAdminRole.id,
      userId: {
        in: users.map((user) => user.id),
      },
    },
  });
}

async function removeStoreManagerRoleFromNonManagers() {
  const storeManagerRole = await prisma.role.findUnique({
    where: { name: 'store-manager' },
    select: { id: true },
  });

  if (!storeManagerRole) {
    return;
  }

  const users = await prisma.user.findMany({
    where: {
      AND: [
        {
          jobRole: {
            not: {
              contains: 'store-manager',
            },
          },
        },
        {
          jobRole: {
            not: {
              contains: 'regional-manager',
            },
          },
        },
      ],
      userRoles: {
        some: {
          roleId: storeManagerRole.id,
        },
      },
    },
    select: {
      id: true,
    },
  });

  if (users.length === 0) {
    return;
  }

  await prisma.userRole.deleteMany({
    where: {
      roleId: storeManagerRole.id,
      userId: {
        in: users.map((user) => user.id),
      },
    },
  });
}

async function main() {
  await upsertHoldingRestaurant();
  await upsertPermissions();
  await upsertRoles();
  await replaceRolePermissions();
  await upsertTrainingPositions();
  await upsertJobRolePositions();
  await upsertTrainingBadges();
  await seedSampleQuiz();
  await assignSuperAdminRole();
  await removeSuperAdminRoleFromStoreUsers();
  await removeStoreManagerRoleFromNonManagers();
}

function runSeed(seedOperation = main, database = prisma, logger = console) {
  return seedOperation()
    .catch((error) => {
      logger.error('Database seed failed:', error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await database.$disconnect();
    });
}

if (require.main === module) {
  runSeed().catch((error) => {
    console.error('Database seed cleanup failed:', error);
    process.exitCode = 1;
  });
}

module.exports = { runSeed };
