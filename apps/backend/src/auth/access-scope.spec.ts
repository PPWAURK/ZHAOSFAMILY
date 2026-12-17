import {
  isHolding,
  isRegionalManager,
  parseJobRoles,
  resolveStoreScope,
  splitJobRoles,
} from './access-scope';

describe('parseJobRoles', () => {
  it('returns an empty list for null, undefined and blank input', () => {
    expect(parseJobRoles(null)).toEqual([]);
    expect(parseJobRoles(undefined)).toEqual([]);
    expect(parseJobRoles('  , ,')).toEqual([]);
  });

  it('splits on commas, trims, lowercases and removes duplicates', () => {
    expect(parseJobRoles(' Store-Manager , holding,HOLDING ')).toEqual([
      'store-manager',
      'holding',
    ]);
  });

  it('maps known legacy aliases to canonical slugs', () => {
    expect(parseJobRoles('HOLDING,RM,SM')).toEqual([
      'holding',
      'regional-manager',
      'store-manager',
    ]);
    expect(parseJobRoles('STORE_MANAGER_PARTNER')).toEqual([
      'store-manager-partner',
    ]);
  });

  it('keeps unknown values so callers can tell they are unrecognised', () => {
    expect(parseJobRoles('mystery-role')).toEqual(['mystery-role']);
  });
});

describe('splitJobRoles', () => {
  it('trims, lowercases and de-duplicates without translating aliases', () => {
    expect(splitJobRoles(' RM, Store-Manager,rm ,')).toEqual([
      'rm',
      'store-manager',
    ]);
    expect(splitJobRoles(null)).toEqual([]);
  });
});

describe('isHolding / isRegionalManager', () => {
  it('detects holding anywhere in a multi-role value', () => {
    expect(isHolding('store-manager,holding')).toBe(true);
    expect(isHolding('store-manager')).toBe(false);
    expect(isHolding(null)).toBe(false);
  });

  it('detects regional manager through its alias', () => {
    expect(isRegionalManager('RM')).toBe(true);
    expect(isRegionalManager('store-manager')).toBe(false);
  });
});

describe('resolveStoreScope', () => {
  const base = { restaurantId: 7, managedRestaurantIds: [8, 9] };

  it('gives holding access to all stores', () => {
    expect(resolveStoreScope({ ...base, jobRole: 'holding' })).toEqual({
      kind: 'all',
    });
  });

  it('gives a regional manager their own store plus managed stores', () => {
    expect(resolveStoreScope({ ...base, jobRole: 'regional-manager' })).toEqual(
      { kind: 'stores', restaurantIds: [7, 8, 9] },
    );
  });

  it('does not duplicate the own store when it is also managed', () => {
    expect(
      resolveStoreScope({
        jobRole: 'regional-manager',
        restaurantId: 8,
        managedRestaurantIds: [8, 9],
      }),
    ).toEqual({ kind: 'stores', restaurantIds: [8, 9] });
  });

  it('pins store-level roles to their own store and ignores managed stores', () => {
    expect(resolveStoreScope({ ...base, jobRole: 'store-manager' })).toEqual({
      kind: 'stores',
      restaurantIds: [7],
    });
  });

  it('pins store manager partners to their own store', () => {
    expect(
      resolveStoreScope({ ...base, jobRole: 'STORE_MANAGER_PARTNER' }),
    ).toEqual({ kind: 'stores', restaurantIds: [7] });
    expect(
      resolveStoreScope({
        ...base,
        jobRole: 'store-manager,STORE_MANAGER_PARTNER',
      }),
    ).toEqual({ kind: 'stores', restaurantIds: [7] });
  });

  it('pins training position codes to the own store', () => {
    for (const jobRole of [
      'FRONT_MANAGER',
      'KITCHEN_NOODLE_STATION',
      'FRONT_VERSATILE',
      'all-rounder',
    ]) {
      expect(resolveStoreScope({ ...base, jobRole })).toEqual({
        kind: 'stores',
        restaurantIds: [7],
      });
    }
  });

  it('takes the widest scope when several roles are present', () => {
    expect(
      resolveStoreScope({ ...base, jobRole: 'store-manager,regional-manager' }),
    ).toEqual({ kind: 'stores', restaurantIds: [7, 8, 9] });
    expect(
      resolveStoreScope({ ...base, jobRole: 'regional-manager,holding' }),
    ).toEqual({ kind: 'all' });
  });

  it('gives no scope to unrecognised or empty job roles', () => {
    expect(resolveStoreScope({ ...base, jobRole: 'mystery-role' })).toEqual({
      kind: 'none',
    });
    expect(resolveStoreScope({ ...base, jobRole: null })).toEqual({
      kind: 'none',
    });
  });

  it('ignores an unrecognised role when a recognised one is present', () => {
    expect(
      resolveStoreScope({ ...base, jobRole: 'mystery-role,store-manager' }),
    ).toEqual({ kind: 'stores', restaurantIds: [7] });
  });
});
