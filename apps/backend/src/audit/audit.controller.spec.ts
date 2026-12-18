import { PERMISSIONS_KEY } from '../auth/permissions';
import { AuditController } from './audit.controller';

describe('AuditController', () => {
  it('is gated by the system.permission.manage permission', () => {
    const required = Reflect.getMetadata(
      PERMISSIONS_KEY,
      Object.getOwnPropertyDescriptor(AuditController.prototype, 'list')
        ?.value as object,
    ) as string[] | undefined;

    expect(required).toEqual(['system.permission.manage']);
  });

  it('delegates to the query service', async () => {
    const list = jest.fn().mockResolvedValue({ items: [], nextCursor: null });
    const controller = new AuditController({ list } as never);

    await controller.list({ limit: 10 });

    expect(list).toHaveBeenCalledWith({ limit: 10 });
  });
});
