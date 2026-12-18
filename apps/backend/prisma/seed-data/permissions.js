const PERMISSIONS = [
  {
    key: 'system.permission.manage',
    description: 'Manage system role assignments',
  },
  {
    key: 'system.analytics.view',
    description: 'View aggregated platform usage analytics',
  },
  {
    key: 'system.analytics.export',
    description: 'Export aggregated platform usage reports',
  },
  {
    key: 'employee.job_role.manage_store',
    description: 'Manage job roles for employees in the same store',
  },
  {
    key: 'training.material.read',
    description: 'Read training material metadata',
  },
  {
    key: 'training.material.play',
    description: 'Open and play training materials',
  },
  {
    key: 'training.material.create',
    description: 'Create training materials',
  },
  {
    key: 'training.material.update',
    description: 'Update training materials',
  },
  {
    key: 'training.material.delete',
    description: 'Delete training materials',
  },
  {
    key: 'training.material.download',
    description: 'Download original training material files',
  },
  {
    key: 'training.position.manage',
    description: 'Manage training positions',
  },
  {
    key: 'training.progress.view_store',
    description: 'View store training progress',
  },
  {
    key: 'training.badge.manage',
    description: 'Manage training badge definitions and requirements',
  },
  {
    key: 'exam.bank.manage',
    description:
      'Manage the exam knowledge base, question bank and exam templates',
  },
  {
    key: 'exam.result.view',
    description: 'View and export exam results of all employees',
  },
  {
    key: 'exam.session.manage',
    description: 'Open proctored exam sessions and follow their participants',
  },
  {
    key: 'exam.online.take',
    description: 'Access online exams and review materials (exam candidates)',
  },
  {
    key: 'training.title.manage',
    description: 'Assign and revoke employee training titles',
  },
  {
    key: 'recruitment.request.manage',
    description: 'Manage recruitment requests from stores',
  },
  {
    key: 'abc.inspection.read',
    description: 'View ABC inspection cycles and grade results',
  },
  {
    key: 'abc.inspection.manage',
    description: 'Record ABC inspection grades and reports',
  },
  {
    key: 'abc.inspection.publish',
    description: 'Publish ABC inspection cycles',
  },
  {
    key: 'reviews.view',
    description: 'View Google reviews of every store',
  },
  {
    key: 'reviews.view_store',
    description: 'View and handle Google reviews of own stores',
  },
  {
    key: 'reviews.manage',
    description: 'Manage Google review settings, AI reports and corrections',
  },
  {
    key: 'case.share.review',
    description: 'Review (approve/reject) shared cases from partners',
  },
  {
    key: 'catalog.product.manage',
    description: 'Create, update, and delete products',
  },
  {
    key: 'catalog.supplier.manage',
    description: 'Create, update, and delete suppliers',
  },
  {
    key: 'catalog.restaurant.manage',
    description: 'Create, update, and delete restaurants',
  },
  {
    key: 'inventory.movement.create',
    description: 'Record manual inventory stock movements',
  },
  {
    key: 'inventory.bureau.manage',
    description:
      'Manage office inventory: overview, purchases, monthly withdrawals',
  },
  {
    key: 'screen_security.audit',
    description:
      'View screen security audit log (screenshot and recording events)',
  },
  {
    key: 'screen_security.delete',
    description: 'Delete screen security event records',
  },
  {
    key: 'recipe.manage',
    description: 'Create, update, publish, and delete recipes',
  },
];

const ROLES = [
  {
    name: 'super-admin',
    description: 'Full first-version system administration access',
    permissions: PERMISSIONS.map((permission) => permission.key),
  },
  {
    name: 'store-manager',
    description: 'Store manager baseline access',
    // No `recruitment.request.manage`: store managers SEND recruitment requests
    // (scoped to their own store) — only HQ reviewers hold the manage permission.
    permissions: [
      'employee.job_role.manage_store',
      'training.material.read',
      'training.material.play',
      'training.progress.view_store',
      'inventory.movement.create',
      'recipe.manage',
      'abc.inspection.read',
      'reviews.view_store',
    ],
  },
  {
    name: 'store-manager-partner',
    description: 'Read-only store operations access for store manager partners',
    permissions: [
      'training.material.read',
      'training.material.play',
      'training.progress.view_store',
      'abc.inspection.read',
      'reviews.view_store',
    ],
  },
  {
    name: 'training-admin',
    description: 'Can manage training materials',
    permissions: [
      'training.material.read',
      'training.material.play',
      'training.material.create',
      'training.material.update',
      'training.material.delete',
      'training.position.manage',
      'training.progress.view_store',
      'training.badge.manage',
      'training.title.manage',
      'recipe.manage',
      'exam.bank.manage',
      'exam.result.view',
      'exam.session.manage',
      'exam.online.take',
    ],
  },
  {
    name: 'examiner',
    description: 'Opens exam sessions with a join code and follows them live',
    permissions: ['exam.session.manage', 'exam.online.take'],
  },
  {
    name: 'exam-candidate',
    description: 'Exam candidate: may access online exams and review materials',
    permissions: ['exam.online.take'],
  },
  {
    name: 'training-viewer',
    description: 'Can view and play training materials',
    permissions: ['training.material.read', 'training.material.play'],
  },
  {
    name: 'recruitment-notification-recipient',
    description: 'Receives notifications about new recruitment requests',
    permissions: [],
  },
  {
    name: 'inspection-admin',
    description: 'Records ABC inspection grades and reports',
    permissions: ['abc.inspection.read', 'abc.inspection.manage'],
  },
];

module.exports = { PERMISSIONS, ROLES };
