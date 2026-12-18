import {
  AUDIT_METADATA_KEY,
  type AuditOptions,
} from '../audit/audit.decorator';
import { AuthController } from './auth.controller';

function auditOf(method: keyof AuthController): AuditOptions | undefined {
  return Reflect.getMetadata(
    AUDIT_METADATA_KEY,
    AuthController.prototype[method],
  ) as AuditOptions | undefined;
}

describe('AuthController audit coverage', () => {
  it.each([
    ['login', 'auth.login'],
    ['register', 'auth.register'],
    ['acceptInvitation', 'auth.invitation.accept'],
    ['forgotPassword', 'auth.password.forgot'],
    ['resetPassword', 'auth.password.reset'],
    ['changeCurrentPassword', 'auth.password.change'],
    ['deleteMe', 'auth.account.delete'],
  ] as const)('%s is audited as %s', (method, action) => {
    expect(auditOf(method)?.action).toBe(action);
  });

  it.each(['login', 'register', 'acceptInvitation'] as const)(
    '%s takes the actor from the response because the route is public',
    (method) => {
      expect(auditOf(method)?.actorFromResult).toBeDefined();
    },
  );

  it.each([
    ['login', ['email']],
    ['register', ['email']],
    ['forgotPassword', ['email']],
  ] as const)('%s captures only %j from the body', (method, fields) => {
    expect(auditOf(method)?.capture).toEqual(fields);
  });

  it.each([
    'resetPassword',
    'changeCurrentPassword',
    'deleteMe',
    'acceptInvitation',
  ] as const)(
    '%s never captures body fields (they hold passwords or tokens)',
    (method) => {
      expect(auditOf(method)?.capture).toBeUndefined();
    },
  );

  it('does not audit refresh or logout (high-volume, low value)', () => {
    expect(auditOf('refresh')).toBeUndefined();
    expect(auditOf('logout')).toBeUndefined();
  });
});
