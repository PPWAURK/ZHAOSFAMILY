import { AuditQueryService } from './audit-query.service';

type FindManyArgs = {
  where: Record<string, unknown>;
  orderBy: unknown;
  take: number;
};

function row(id: number, overrides: Record<string, unknown> = {}) {
  return {
    id: BigInt(id),
    actorUserId: 16,
    action: 'user.roles.update',
    targetType: 'user',
    targetId: '146',
    outcome: 'success',
    metadata: { roleNames: ['training-viewer'] },
    ip: '203.0.113.9',
    userAgent: 'Jest',
    requestId: 'req-12345678',
    createdAt: new Date('2026-12-18T15:03:12.461Z'),
    ...overrides,
  };
}

function setup(rows: ReturnType<typeof row>[] = []) {
  const findMany = jest
    .fn<Promise<ReturnType<typeof row>[]>, [FindManyArgs]>()
    .mockResolvedValue(rows);
  const service = new AuditQueryService({ auditLog: { findMany } } as never);

  return { service, findMany };
}

describe('AuditQueryService.list', () => {
  it('returns newest first with a default page size of 50 (fetches one extra to detect more)', async () => {
    const { service, findMany } = setup();

    await service.list({});

    expect(findMany).toHaveBeenCalledWith({
      where: {},
      orderBy: { id: 'desc' },
      take: 51,
    });
  });

  it('serializes bigint ids and dates so the JSON response never throws', async () => {
    const { service } = setup([row(9)]);

    const result = await service.list({});

    expect(result.items[0]).toEqual({
      id: '9',
      actorUserId: 16,
      action: 'user.roles.update',
      targetType: 'user',
      targetId: '146',
      outcome: 'success',
      metadata: { roleNames: ['training-viewer'] },
      ip: '203.0.113.9',
      userAgent: 'Jest',
      requestId: 'req-12345678',
      createdAt: '2026-12-18T15:03:12.461Z',
    });
    expect(() => JSON.stringify(result)).not.toThrow();
  });

  it('gives a nextCursor only when there are more rows, and trims the extra row', async () => {
    const { service } = setup([row(30), row(29), row(28)]);

    const result = await service.list({ limit: 2 });

    expect(result.items.map((item) => item.id)).toEqual(['30', '29']);
    expect(result.nextCursor).toBe('29');
  });

  it('has no nextCursor on the last page', async () => {
    const { service } = setup([row(2), row(1)]);

    const result = await service.list({ limit: 2 });

    expect(result.items).toHaveLength(2);
    expect(result.nextCursor).toBeNull();
  });

  it('continues after the cursor (keyset on id, stable while new rows arrive)', async () => {
    const { service, findMany } = setup();

    await service.list({ cursor: '29' });

    expect(findMany.mock.calls[0][0].where).toEqual({ id: { lt: BigInt(29) } });
  });

  it('applies every filter and a createdAt range', async () => {
    const { service, findMany } = setup();

    await service.list({
      actorUserId: 16,
      action: 'auth.login',
      targetType: 'user',
      targetId: '146',
      outcome: 'failure',
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-18T00:00:00.000Z',
    });

    expect(findMany.mock.calls[0][0].where).toEqual({
      actorUserId: 16,
      action: 'auth.login',
      targetType: 'user',
      targetId: '146',
      outcome: 'failure',
      createdAt: {
        gte: new Date('2026-12-01T00:00:00.000Z'),
        lte: new Date('2026-12-18T00:00:00.000Z'),
      },
    });
  });

  it('caps the page size at 100', async () => {
    const { service, findMany } = setup();

    await service.list({ limit: 5000 });

    expect(findMany.mock.calls[0][0].take).toBe(101);
  });

  it('rejects a cursor that is not a positive integer', async () => {
    const { service } = setup();

    await expect(service.list({ cursor: '1; DROP TABLE' })).rejects.toThrow(
      'INVALID_CURSOR',
    );
  });
});
