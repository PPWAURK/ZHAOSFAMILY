import { runWithRequestContext } from '../observability/request-context';
import { AuditService } from './audit.service';

type CreateArgument = { data: Record<string, unknown> };
type CreateMock = jest.Mock<Promise<unknown>, [CreateArgument]>;

function createService(createImpl?: CreateMock) {
  const create: CreateMock =
    createImpl ??
    jest.fn<Promise<unknown>, [CreateArgument]>().mockResolvedValue({});
  const prisma = { auditLog: { create } };

  return { service: new AuditService(prisma as never), create };
}

describe('AuditService.record', () => {
  it('stores the entry with request id, ip and user agent from the request context', async () => {
    const { service, create } = createService();

    await runWithRequestContext(
      { requestId: 'req-12345678', ip: '203.0.113.9', userAgent: 'Jest/1.0' },
      () =>
        service.record({
          action: 'user.role.update',
          actorUserId: 7,
          targetType: 'user',
          targetId: 348,
          metadata: { roleNames: ['admin'] },
        }),
    );

    expect(create).toHaveBeenCalledWith({
      data: {
        actorUserId: 7,
        action: 'user.role.update',
        targetType: 'user',
        targetId: '348',
        outcome: 'success',
        metadata: { roleNames: ['admin'] },
        ip: '203.0.113.9',
        userAgent: 'Jest/1.0',
        requestId: 'req-12345678',
      },
    });
  });

  it('works outside a request (scripts, cron)', async () => {
    const { service, create } = createService();

    await service.record({ action: 'maintenance.purge' });

    expect(create.mock.calls[0][0].data).toMatchObject({
      action: 'maintenance.purge',
      outcome: 'success',
      actorUserId: null,
      requestId: null,
      ip: null,
    });
  });

  it('records a failure outcome', async () => {
    const { service, create } = createService();

    await service.record({ action: 'auth.login', outcome: 'failure' });

    expect(create.mock.calls[0][0].data.outcome).toBe('failure');
  });

  it('redacts secrets in metadata before storing', async () => {
    const { service, create } = createService();

    await service.record({
      action: 'auth.password.change',
      metadata: { newPassword: 'hunter2', note: 'ok' },
    });

    expect(create.mock.calls[0][0].data.metadata).toEqual({
      newPassword: '[redacted]',
      note: 'ok',
    });
  });

  it('cuts overlong ip, user agent and action to the column sizes', async () => {
    const { service, create } = createService();

    await runWithRequestContext(
      {
        requestId: 'req-12345678',
        ip: 'i'.repeat(100),
        userAgent: 'u'.repeat(900),
      },
      () => service.record({ action: 'a'.repeat(200) }),
    );

    const data = create.mock.calls[0][0].data;
    expect(data.ip).toHaveLength(45);
    expect(data.userAgent).toHaveLength(255);
    expect(data.action).toHaveLength(64);
  });

  it('never throws when the database write fails, so a business request is not failed by auditing', async () => {
    const { service } = createService(
      jest
        .fn<Promise<unknown>, [CreateArgument]>()
        .mockRejectedValue(new Error('db down')),
    );

    await expect(service.record({ action: 'x' })).resolves.toBeUndefined();
  });
});
