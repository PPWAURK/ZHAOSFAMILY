import { buildCardVisibilityWhere } from './recipe-card-visibility';

function actor(jobRole: string | null, permissions: string[] = []) {
  return { id: 1, jobRole, permissions };
}

const ASSIGNED_ONLY = (roles: string[]) => ({
  status: 'published',
  jobRoles: { some: { jobRole: { in: roles } } },
});

describe('buildCardVisibilityWhere', () => {
  it('lets headquarters see every card, drafts included', () => {
    expect(buildCardVisibilityWhere(actor('holding'))).toEqual({});
  });

  it('lets headquarters see every card even with other job roles listed', () => {
    expect(buildCardVisibilityWhere(actor('store-manager,holding'))).toEqual(
      {},
    );
  });

  it('limits a store partner to published cards for the partner role', () => {
    expect(
      buildCardVisibilityWhere(actor('store-manager,STORE_MANAGER_PARTNER')),
    ).toEqual(ASSIGNED_ONLY(['store-manager', 'STORE_MANAGER_PARTNER']));
  });

  it('limits a regional manager to published cards for that role', () => {
    expect(buildCardVisibilityWhere(actor('regional-manager'))).toEqual(
      ASSIGNED_ONLY(['regional-manager']),
    );
  });

  it('does not let permissions open cards to non-headquarters staff', () => {
    const permissions = ['recipe.manage', 'system.permission.manage'];

    expect(
      buildCardVisibilityWhere(actor('store-manager', permissions)),
    ).toEqual(ASSIGNED_ONLY(['store-manager']));
    expect(buildCardVisibilityWhere(actor(null, permissions))).toEqual({
      id: -1,
    });
  });

  it('does not treat other management job titles as headquarters', () => {
    for (const role of [
      'store-manager',
      'front-manager',
      'back-manager',
      'back-assistant',
    ]) {
      expect(buildCardVisibilityWhere(actor(role))).toHaveProperty(
        'status',
        'published',
      );
    }
  });

  it('shows nothing to someone without a job role', () => {
    expect(buildCardVisibilityWhere(actor(null))).toEqual({ id: -1 });
    expect(buildCardVisibilityWhere(actor('  , '))).toEqual({ id: -1 });
  });
});
