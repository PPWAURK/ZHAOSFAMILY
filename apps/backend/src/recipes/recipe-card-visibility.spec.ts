import { buildCardVisibilityWhere } from './recipe-card-visibility';

function actor(jobRole: string | null, permissions: string[] = []) {
  return { id: 1, jobRole, permissions };
}

describe('buildCardVisibilityWhere', () => {
  it('lets a recipe manager see every card, drafts included', () => {
    expect(
      buildCardVisibilityWhere(actor('holding', ['recipe.manage'])),
    ).toEqual({});
  });

  it('lets a permission administrator see every card', () => {
    expect(
      buildCardVisibilityWhere(actor(null, ['system.permission.manage'])),
    ).toEqual({});
  });

  it('limits a store partner to published cards for the partner role', () => {
    const where = buildCardVisibilityWhere(
      actor('store-manager,STORE_MANAGER_PARTNER'),
    );

    expect(where).toEqual({
      status: 'published',
      jobRoles: {
        some: { jobRole: { in: ['store-manager', 'STORE_MANAGER_PARTNER'] } },
      },
    });
  });

  it('limits a regional manager to published cards for that role', () => {
    expect(buildCardVisibilityWhere(actor('regional-manager'))).toEqual({
      status: 'published',
      jobRoles: { some: { jobRole: { in: ['regional-manager'] } } },
    });
  });

  it('does not treat management job titles as administrators', () => {
    for (const role of [
      'holding',
      'store-manager',
      'front-manager',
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
