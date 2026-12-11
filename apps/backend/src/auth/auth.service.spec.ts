import {
  BadRequestException,
  ConflictException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  createHash,
  createHmac,
  randomBytes,
  scrypt as scryptCallback,
} from 'node:crypto';
import { promisify } from 'node:util';
import { AuthService } from './auth.service';
import { deleteUserAccountRecords } from './user-account-deletion';

jest.mock('./user-account-deletion', () => ({
  deleteUserAccountRecords: jest.fn().mockResolvedValue(undefined),
}));

const scrypt = promisify(scryptCallback);
const TEST_AUTH_TOKEN_SECRET = 'test-auth-token-secret';

function signTestAccessToken(sub: number): string {
  const payload = { sub, exp: Math.floor(Date.now() / 1000) + 3600 };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
    'base64url',
  );
  const signature = createHmac('sha256', TEST_AUTH_TOKEN_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  return `${encodedPayload}.${signature}`;
}

async function makeTestPasswordHash(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = (await scrypt(password, salt, 64)) as Buffer;

  return `scrypt$${salt}$${derivedKey.toString('hex')}`;
}

type FindUniqueUserArgs = {
  where: {
    email: string;
  };
  select:
    | {
        id: true;
      }
    | {
        id: true;
        accountStatus: true;
      }
    | {
        id: true;
        preferredLanguage: true;
      };
};

type CreateUserArgs = {
  data: {
    familyName: string;
    givenName: string;
    name: string;
    email: string;
    emailVerified: boolean;
    passwordHash: string;
    restaurantId: number;
    birthday: Date | null;
    jobRole: string | null;
    profilePhoto: string | null;
    userLevel: number;
    acceptedTerms: boolean;
    preferredLanguage: 'zh' | 'en' | 'fr';
  };
  include: {
    restaurant: {
      select: {
        id: true;
        name: true;
        address: true;
        photoObjectKey: true;
      };
    };
  };
};

type UpdateUserCall = {
  where: {
    id: number;
  };
  data: Record<string, unknown>;
};

type PasswordResetMailCall = {
  email: string;
  language: string;
  resetUrl: string;
};

type EmployeeInvitationMailCall = {
  email: string;
  invitationUrl: string;
  language: 'zh' | 'en' | 'fr';
  storeName: string;
};

describe('AuthService', () => {
  function createService(options?: {
    existingUser?: { id: number; accountStatus?: string } | null;
    passwordResetDebug?: boolean;
  }) {
    const findUnique = jest.fn<
      Promise<{ id: number } | null>,
      [FindUniqueUserArgs]
    >();
    const create = jest.fn<
      Promise<Record<string, unknown>>,
      [CreateUserArgs]
    >();
    const findFirst = jest.fn();
    const findManyUsers = jest.fn().mockResolvedValue([]);
    const update = jest.fn();
    const createRefreshSession = jest.fn();
    const updateManyRefreshSessions = jest.fn();
    const findUniqueRefreshSession = jest.fn();
    const updateRefreshSession = jest.fn();
    const findManyUserRoles = jest.fn();
    const deleteManyUserRoles = jest.fn();
    const deleteManyPushTokens = jest.fn();
    const role = {
      findUnique: jest.fn(),
    };
    const createManyUserRoles = jest.fn();
    const runTransaction = jest.fn(
      (
        operations:
          | unknown[]
          | ((tx: {
              role: typeof role;
              user: { update: typeof update };
              userRole: { createMany: typeof createManyUserRoles };
            }) => unknown),
      ) =>
        Promise.resolve(
          typeof operations === 'function'
            ? operations({
                role,
                user: { update },
                userRole: { createMany: createManyUserRoles },
              })
            : operations,
        ),
    );
    const ensureRestaurantExists = jest.fn<Promise<void>, [number]>();
    const sendResetPasswordEmail = jest.fn<
      Promise<void>,
      [PasswordResetMailCall]
    >();
    const sendEmployeePendingApprovalEmail = jest.fn<
      Promise<void>,
      [unknown]
    >();
    const sendEmployeeInvitationEmail = jest.fn<
      Promise<void>,
      [EmployeeInvitationMailCall]
    >();

    findUnique.mockResolvedValue(options?.existingUser ?? null);
    const registrationUser = {
      id: 7,
      familyName: 'Zhao',
      givenName: 'Lina',
      name: 'Zhao Lina',
      email: 'lina@example.com',
      emailVerified: false,
      accountStatus: 'pending',
      restaurantId: 3,
      restaurant: {
        id: 3,
        name: 'ZHAO Test',
        address: '1 Rue Test',
        photoObjectKey: null,
      },
      birthday: new Date('1995-03-01T00:00:00.000Z'),
      jobRole: 'front-of-house',
      phone: null,
      address: null,
      profilePhoto: 'data:image/png;base64,abc123',
      userLevel: 0,
      preferredLanguage: 'fr',
    };
    create.mockResolvedValue(registrationUser);
    update.mockResolvedValue(registrationUser);
    createRefreshSession.mockResolvedValue({ id: 1 });
    findManyUserRoles.mockResolvedValue([]);
    role.findUnique.mockResolvedValue({ id: 8 });
    ensureRestaurantExists.mockResolvedValue(undefined);
    const prismaService = {
      user: {
        findUnique,
        findFirst,
        findMany: findManyUsers,
        create,
        update,
      },
      refreshSession: {
        create: createRefreshSession,
        findUnique: findUniqueRefreshSession,
        update: updateRefreshSession,
        updateMany: updateManyRefreshSessions,
      },
      userRole: {
        createMany: createManyUserRoles,
        findMany: findManyUserRoles,
        deleteMany: deleteManyUserRoles,
      },
      pushToken: {
        deleteMany: deleteManyPushTokens,
      },
      $transaction: runTransaction,
    };
    const restaurantsService = {
      ensureRestaurantExists,
    };
    const configService = {
      get: jest.fn((key: string) =>
        key === 'AUTH_TOKEN_SECRET'
          ? 'test-auth-token-secret'
          : key === 'APP_WEB_URL'
            ? 'http://localhost:3000'
            : key === 'PASSWORD_RESET_DEBUG' && options?.passwordResetDebug
              ? 'true'
              : undefined,
      ),
    };
    const mailService = {
      sendEmployeePendingApprovalEmail,
      sendEmployeeInvitationEmail,
      sendResetPasswordEmail,
    };
    const notificationsService = { sendToUsers: jest.fn() };

    return {
      prismaService,
      restaurantsService,
      mailService,
      authService: new AuthService(
        prismaService as never,
        restaurantsService as never,
        configService as never,
        mailService as never,
        notificationsService as never,
      ),
      notificationsService,
    };
  }

  it('sorts permissions returned from assigned roles', async () => {
    const { authService, prismaService } = createService();
    prismaService.userRole.findMany.mockResolvedValue([
      {
        role: {
          rolePermissions: [
            { permission: { key: 'training.material.read' } },
            { permission: { key: 'abc.inspection.read' } },
          ],
        },
      },
    ] as never);

    const queryUserPermissions = (
      authService as unknown as {
        queryUserPermissions: (userId: number) => Promise<string[]>;
      }
    ).queryUserPermissions;

    await expect(queryUserPermissions.call(authService, 7)).resolves.toEqual([
      'abc.inspection.read',
      'training.material.read',
    ]);
  });

  it('creates a user from the registration payload', async () => {
    const { authService, mailService, prismaService, restaurantsService } =
      createService();

    const result = await authService.register({
      familyName: 'Zhao',
      givenName: 'Lina',
      email: '  LINA@EXAMPLE.COM ',
      password: 'password123',
      restaurantId: 3,
      birthday: '1995-03-01',
      jobRole: 'front-of-house',
      profilePhotoDataUrl: 'data:image/png;base64,abc123',
      acceptedTerms: true,
      language: 'fr',
    });

    expect(restaurantsService.ensureRestaurantExists).toHaveBeenCalledWith(3);
    expect(prismaService.user.findUnique).toHaveBeenCalledWith({
      where: {
        email: 'lina@example.com',
      },
      select: {
        id: true,
        accountStatus: true,
      },
    });
    expect(prismaService.user.create).toHaveBeenCalledTimes(1);
    const [createCall] = prismaService.user.create.mock.calls as [
      [CreateUserArgs],
    ];
    expect(createCall[0].data).toMatchObject({
      familyName: 'Zhao',
      givenName: 'Lina',
      name: 'Zhao Lina',
      email: 'lina@example.com',
      emailVerified: false,
      accountStatus: 'pending',
      restaurantId: 3,
      birthday: new Date('1995-03-01T00:00:00.000Z'),
      jobRole: 'front-of-house',
      profilePhoto: 'data:image/png;base64,abc123',
      userLevel: 0,
      acceptedTerms: true,
      preferredLanguage: 'fr',
    });
    expect(createCall[0].data.passwordHash).toMatch(/^scrypt\$/);
    expect(createCall[0].include).toEqual({
      restaurant: {
        select: {
          id: true,
          name: true,
          address: true,
          photoObjectKey: true,
        },
      },
    });
    // Registration creates a pending account that requires HQ approval;
    // no session is issued until the account is approved.
    expect(prismaService.refreshSession.create).not.toHaveBeenCalled();
    expect(mailService.sendEmployeePendingApprovalEmail).toHaveBeenCalledWith({
      to: 'lina@example.com',
      employeeName: 'Zhao Lina',
      language: 'fr',
    });
    expect(result.message).toBe('REGISTRATION_PENDING_APPROVAL');
    expect(result.user).toMatchObject({
      id: 7,
      email: 'lina@example.com',
      storeName: 'ZHAO Test',
    });
  });

  it('notifies every store manager at the registering employee restaurant', async () => {
    const { authService, prismaService, notificationsService } =
      createService();
    prismaService.user.findMany.mockResolvedValue([
      { id: 11, jobRole: 'store-manager', preferredLanguage: 'en' },
      {
        id: 12,
        jobRole: 'front-of-house,store-manager',
        preferredLanguage: 'zh',
      },
      { id: 13, jobRole: 'regional-manager', preferredLanguage: 'fr' },
      { id: 14, jobRole: 'assistant-store-manager', preferredLanguage: 'fr' },
    ]);

    await authService.register({
      familyName: 'Zhao',
      givenName: 'Lina',
      email: 'lina@example.com',
      password: 'password123',
      restaurantId: 3,
      birthday: '1995-03-01',
      acceptedTerms: true,
      language: 'fr',
    });

    expect(prismaService.user.findMany).toHaveBeenCalledWith({
      where: { restaurantId: 3, accountStatus: 'approved' },
      select: { id: true, jobRole: true, preferredLanguage: true },
    });
    expect(notificationsService.sendToUsers).toHaveBeenNthCalledWith(1, [11], {
      title: 'A new teammate would like to join',
      body: 'Zhao Lina has applied to join ZHAO Test. Take a moment to review the application when you can.',
      data: { type: 'employee-registration', employeeId: '7' },
    });
    expect(notificationsService.sendToUsers).toHaveBeenNthCalledWith(2, [12], {
      title: '有新伙伴想加入',
      body: 'Zhao Lina 申请加入 ZHAO Test，请抽空看看这份申请吧。',
      data: { type: 'employee-registration', employeeId: '7' },
    });
    expect(notificationsService.sendToUsers).toHaveBeenCalledTimes(2);
  });

  it('does not fail registration when manager notification delivery fails', async () => {
    const { authService, prismaService, notificationsService } =
      createService();
    prismaService.user.findMany.mockResolvedValue([
      { id: 11, jobRole: 'store-manager', preferredLanguage: 'fr' },
    ]);
    notificationsService.sendToUsers.mockRejectedValueOnce(
      new Error('push unavailable'),
    );

    await expect(
      authService.register({
        familyName: 'Zhao',
        givenName: 'Lina',
        email: 'lina@example.com',
        password: 'password123',
        restaurantId: 3,
        acceptedTerms: true,
        language: 'fr',
      }),
    ).resolves.toMatchObject({ message: 'REGISTRATION_PENDING_APPROVAL' });
  });

  it('rejects registration when terms are not accepted', async () => {
    const { authService } = createService();

    await expect(
      authService.register({
        familyName: 'Zhao',
        givenName: 'Lina',
        email: 'lina@example.com',
        password: 'password123',
        restaurantId: 3,
        acceptedTerms: false,
        language: 'fr',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects duplicate emails', async () => {
    const { authService } = createService({
      existingUser: { id: 2 },
    });

    await expect(
      authService.register({
        familyName: 'Zhao',
        givenName: 'Lina',
        email: 'lina@example.com',
        password: 'password123',
        restaurantId: 3,
        acceptedTerms: true,
        language: 'fr',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('allows a rejected employee to submit a new registration', async () => {
    const { authService, prismaService, restaurantsService } = createService({
      existingUser: { id: 2, accountStatus: 'rejected' },
    });

    const result = await authService.register({
      familyName: 'Zhao',
      givenName: 'Lina',
      email: 'lina@example.com',
      password: 'new-password123',
      restaurantId: 4,
      jobRole: 'kitchen',
      acceptedTerms: true,
      language: 'zh',
    });

    expect(restaurantsService.ensureRestaurantExists).toHaveBeenCalledWith(4);
    expect(prismaService.user.create).not.toHaveBeenCalled();
    const [updateCall] = prismaService.user.update.mock.calls[0] as [
      UpdateUserCall,
    ];
    expect(updateCall).toMatchObject({
      where: { id: 2 },
      data: {
        familyName: 'Zhao',
        givenName: 'Lina',
        email: 'lina@example.com',
        accountStatus: 'pending',
        accountReviewedAt: null,
        accountReviewedByUserId: null,
        restaurantId: 4,
        jobRole: 'kitchen',
        acceptedTerms: true,
        preferredLanguage: 'zh',
      },
    });
    expect(result.message).toBe('REGISTRATION_PENDING_APPROVAL');
  });

  it('stores null birthday when registration omits birthday', async () => {
    const { authService, prismaService } = createService();

    await authService.register({
      familyName: 'Zhao',
      givenName: 'Lina',
      email: 'lina@example.com',
      password: 'password123',
      restaurantId: 3,
      acceptedTerms: true,
      language: 'fr',
    });

    const [createCall] = prismaService.user.create.mock.calls as [
      [CreateUserArgs],
    ];
    expect(createCall[0].data.birthday).toBeNull();
  });

  it('rejects invalid birthday instead of passing Invalid Date to Prisma', async () => {
    const { authService, prismaService } = createService();

    await expect(
      authService.register({
        familyName: 'Zhao',
        givenName: 'Lina',
        email: 'lina@example.com',
        password: 'password123',
        restaurantId: 3,
        birthday: 'not-a-date',
        acceptedTerms: true,
        language: 'fr',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prismaService.user.create).not.toHaveBeenCalled();
  });

  it('stores only a hashed reset token for existing users', async () => {
    const { authService, prismaService, mailService } = createService();

    prismaService.user.findUnique.mockResolvedValueOnce({
      id: 12,
      preferredLanguage: 'zh',
    });

    await expect(
      authService.forgotPassword({ email: ' USER@EXAMPLE.COM ' }),
    ).resolves.toEqual({
      message: 'PASSWORD_RESET_REQUESTED',
    });

    expect(prismaService.user.findUnique).toHaveBeenCalledWith({
      where: { email: 'user@example.com' },
      select: {
        id: true,
        preferredLanguage: true,
      },
    });
    expect(prismaService.user.update).toHaveBeenCalledTimes(1);
    const [updateCall] = prismaService.user.update.mock.calls[0] as [
      UpdateUserCall,
    ];
    expect(updateCall.where).toEqual({ id: 12 });
    expect(updateCall.data.passwordResetTokenHash).toHaveLength(64);
    expect(updateCall.data.passwordResetTokenHash).not.toContain('.');
    expect(updateCall.data.passwordResetExpiresAt).toBeInstanceOf(Date);
    expect(mailService.sendResetPasswordEmail).toHaveBeenCalledTimes(1);
    const [mailCall] = mailService.sendResetPasswordEmail.mock.calls[0];
    expect(mailCall.email).toBe('user@example.com');
    expect(mailCall.language).toBe('zh');
    expect(mailCall.resetUrl).toMatch(
      /^http:\/\/localhost:3000\/reset-password\?token=.+/,
    );
  });

  it('records the mobile onboarding completion timestamp for the current user', async () => {
    const { authService, prismaService } = createService();
    const completedAt = new Date('2026-07-27T12:00:00.000Z');

    prismaService.user.update.mockResolvedValueOnce({
      id: 7,
      familyName: 'Zhao',
      givenName: 'Lina',
      name: 'Zhao Lina',
      email: 'lina@example.com',
      emailVerified: true,
      accountStatus: 'approved',
      restaurantId: 3,
      restaurant: {
        id: 3,
        name: 'ZHAO Test',
        address: '1 Rue Test',
        photoObjectKey: null,
      },
      birthday: null,
      jobRole: 'front-of-house',
      phone: null,
      address: null,
      profilePhoto: null,
      userLevel: 0,
      preferredLanguage: 'fr',
      mobileOnboardingCompletedAt: completedAt,
    });

    const result = await authService.updateCurrentUser(signTestAccessToken(7), {
      completedMobileOnboarding: true,
    });

    const [updateCall] = prismaService.user.update.mock.calls[0] as [
      UpdateUserCall,
    ];
    expect(updateCall.where).toEqual({ id: 7 });
    expect(updateCall.data.mobileOnboardingCompletedAt).toBeInstanceOf(Date);
    expect(result.mobileOnboardingCompletedAt).toBe(completedAt.toISOString());
  });

  it('does not alter mobile onboarding completion for other profile updates', async () => {
    const { authService, prismaService } = createService();

    prismaService.user.update.mockResolvedValueOnce({
      id: 7,
      familyName: 'Zhao',
      givenName: 'Lina',
      name: 'Zhao Lina',
      email: 'lina@example.com',
      emailVerified: true,
      accountStatus: 'approved',
      restaurantId: 3,
      restaurant: {
        id: 3,
        name: 'ZHAO Test',
        address: '1 Rue Test',
        photoObjectKey: null,
      },
      birthday: null,
      jobRole: 'front-of-house',
      phone: '0600000000',
      address: null,
      profilePhoto: null,
      userLevel: 0,
      preferredLanguage: 'fr',
      mobileOnboardingCompletedAt: null,
    });

    await authService.updateCurrentUser(signTestAccessToken(7), {
      phone: '0600000000',
    });

    const [updateCall] = prismaService.user.update.mock.calls[0] as [
      UpdateUserCall,
    ];
    expect(updateCall.data).not.toHaveProperty('mobileOnboardingCompletedAt');
    expect(updateCall.data).toMatchObject({ phone: '0600000000' });
  });

  it('can expose reset URL when local password reset debug is enabled', async () => {
    const { authService, prismaService } = createService({
      passwordResetDebug: true,
    });

    prismaService.user.findUnique.mockResolvedValueOnce({
      id: 12,
      preferredLanguage: 'fr',
    });

    const result = await authService.forgotPassword({
      email: 'user@example.com',
    });

    expect(result.message).toBe('PASSWORD_RESET_REQUESTED');
    expect(result.resetUrl).toMatch(
      /^http:\/\/localhost:3000\/reset-password\?token=.+/,
    );
  });

  it('does not reveal whether a forgot-password email exists', async () => {
    const { authService, prismaService, mailService } = createService();

    prismaService.user.findUnique.mockResolvedValueOnce(null);

    await expect(
      authService.forgotPassword({ email: 'missing@example.com' }),
    ).resolves.toEqual({
      message: 'PASSWORD_RESET_REQUESTED',
    });

    expect(prismaService.user.update).not.toHaveBeenCalled();
    expect(mailService.sendResetPasswordEmail).not.toHaveBeenCalled();
  });

  it('resets password and clears reset token fields', async () => {
    const { authService, prismaService } = createService();
    const token = 'reset-token-with-enough-length';

    prismaService.user.findFirst.mockResolvedValueOnce({
      id: 9,
      passwordResetExpiresAt: new Date(Date.now() + 60_000),
    });

    await expect(
      authService.resetPassword({ token, password: 'newPassword123' }),
    ).resolves.toEqual({
      message: 'PASSWORD_RESET',
    });

    expect(prismaService.user.findFirst).toHaveBeenCalledWith({
      where: {
        passwordResetTokenHash: createHash('sha256')
          .update(token)
          .digest('hex'),
      },
      select: {
        id: true,
        passwordResetExpiresAt: true,
      },
    });
    const [updateCall] = prismaService.user.update.mock.calls[0] as [
      UpdateUserCall,
    ];
    expect(updateCall.where).toEqual({ id: 9 });
    expect(updateCall.data.passwordHash).toMatch(/^scrypt\$/);
    expect(updateCall.data.passwordResetTokenHash).toBeNull();
    expect(updateCall.data.passwordResetExpiresAt).toBeNull();
  });

  it('rejects expired reset tokens', async () => {
    const { authService, prismaService } = createService();

    prismaService.user.findFirst.mockResolvedValueOnce({
      id: 9,
      passwordResetExpiresAt: new Date(Date.now() - 60_000),
    });

    await expect(
      authService.resetPassword({
        token: 'expired-reset-token-with-enough-length',
        password: 'newPassword123',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('creates a hashed seven-day invitation and sends the web setup link', async () => {
    const { authService, mailService, prismaService } = createService();

    await authService.sendEmployeeInvitation({
      email: ' Partner@Example.com ',
      inviterName: 'Manager Zhao',
      jobRole: 'front-server',
      language: 'zh',
      restaurantId: 3,
      storeName: 'ZHAO Test',
    });

    const [createCall] = prismaService.user.create.mock.calls[0] as [
      { data: Record<string, unknown> },
    ];
    const [mailCall] = mailService.sendEmployeeInvitationEmail.mock.calls[0];
    const invitationToken = new URL(mailCall.invitationUrl).searchParams.get(
      'token',
    );

    expect(createCall.data).toMatchObject({
      accountStatus: 'invited',
      email: 'partner@example.com',
      emailVerified: false,
      jobRole: 'front-server',
      restaurantId: 3,
    });
    expect(createCall.data.passwordHash).toMatch(/^scrypt\$/);
    expect(createCall.data.invitationTokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(createCall.data.invitationExpiresAt).toBeInstanceOf(Date);
    expect(
      (createCall.data.invitationExpiresAt as Date).getTime(),
    ).toBeGreaterThan(Date.now() + 6 * 24 * 60 * 60 * 1000);
    expect(invitationToken).toEqual(expect.any(String));
    expect(createCall.data.invitationTokenHash).toBe(
      createHash('sha256').update(invitationToken!).digest('hex'),
    );
    expect(mailCall).toMatchObject({
      email: 'partner@example.com',
      inviterName: 'Manager Zhao',
      language: 'zh',
      storeName: 'ZHAO Test',
    });
    expect(mailCall.invitationUrl).toMatch(
      /^http:\/\/localhost:3000\/accept-invitation\?token=.+/,
    );
  });

  it('reissues an unaccepted invitation but never overwrites an existing account', async () => {
    const { authService, mailService, prismaService } = createService({
      existingUser: { id: 12, accountStatus: 'invited' },
    });

    await authService.sendEmployeeInvitation({
      email: 'partner@example.com',
      inviterName: 'Manager Zhao',
      jobRole: 'front-server',
      language: 'fr',
      restaurantId: 3,
      storeName: 'ZHAO Test',
    });

    expect(prismaService.user.create).not.toHaveBeenCalled();
    const [updateCall] = prismaService.user.update.mock.calls[0] as [
      UpdateUserCall,
    ];
    expect(updateCall.where).toEqual({ id: 12 });
    expect(updateCall.data.accountStatus).toBe('invited');
    expect(mailService.sendEmployeeInvitationEmail).toHaveBeenCalledTimes(1);

    prismaService.user.findUnique.mockResolvedValueOnce({
      id: 99,
      accountStatus: 'approved',
    });

    await expect(
      authService.sendEmployeeInvitation({
        email: 'existing@example.com',
        inviterName: 'Manager Zhao',
        jobRole: 'front-server',
        language: 'fr',
        restaurantId: 3,
        storeName: 'ZHAO Test',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('preserves the inactive invitation for retry when email delivery fails', async () => {
    const { authService, mailService, prismaService } = createService();
    mailService.sendEmployeeInvitationEmail.mockRejectedValueOnce(
      new Error('BREVO_UNAVAILABLE'),
    );

    await expect(
      authService.sendEmployeeInvitation({
        email: 'partner@example.com',
        inviterName: 'Manager Zhao',
        jobRole: 'front-server',
        language: 'en',
        restaurantId: 3,
        storeName: 'ZHAO Test',
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);

    expect(prismaService.user.create).toHaveBeenCalledTimes(1);
  });

  it('accepts a valid invitation and returns a login session', async () => {
    const { authService, prismaService } = createService();
    const token = 'invitation-token-with-enough-length';
    const invitedUser = {
      id: 21,
      familyName: '',
      givenName: '',
      name: '',
      email: 'invitee@example.com',
      emailVerified: false,
      passwordHash: 'pending',
      restaurantId: 3,
      restaurant: {
        id: 3,
        name: 'ZHAO Test',
        address: '1 Rue Test',
        photoObjectKey: null,
      },
      birthday: null,
      jobRole: null,
      phone: null,
      address: null,
      profilePhoto: null,
      userLevel: 0,
      preferredLanguage: 'fr',
      acceptedTerms: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      invitationTokenHash: createHash('sha256').update(token).digest('hex'),
      invitationExpiresAt: new Date(Date.now() + 60_000),
      passwordResetTokenHash: null,
      passwordResetExpiresAt: null,
    };

    prismaService.user.findFirst.mockResolvedValueOnce(invitedUser);
    prismaService.user.update.mockResolvedValueOnce({
      ...invitedUser,
      familyName: 'Zhao Lina',
      name: 'Zhao Lina',
      emailVerified: true,
      invitationTokenHash: null,
      invitationExpiresAt: null,
    });

    const result = await authService.acceptInvitation({
      token,
      name: ' Zhao Lina ',
      password: 'password123',
    });

    expect(result.accessToken).toEqual(expect.any(String));
    expect(result.user).toMatchObject({
      id: 21,
      name: 'Zhao Lina',
      email: 'invitee@example.com',
      emailVerified: true,
      storeName: 'ZHAO Test',
    });
    const [updateCall] = prismaService.user.update.mock.calls[0] as [
      UpdateUserCall,
    ];
    expect(updateCall.data).toMatchObject({
      familyName: 'Zhao Lina',
      givenName: '',
      name: 'Zhao Lina',
      emailVerified: true,
      invitationTokenHash: null,
      invitationExpiresAt: null,
    });
    expect(updateCall.data.passwordHash).toMatch(/^scrypt\$/);
    expect(prismaService.userRole.createMany).toHaveBeenCalledWith({
      data: [{ userId: 21, roleId: 8 }],
      skipDuplicates: true,
    });
  });

  it('deletes the account when the password matches', async () => {
    const { authService, prismaService } = createService();
    const passwordHash = await makeTestPasswordHash('current-password');

    prismaService.user.findUnique.mockResolvedValue({
      id: 42,
      passwordHash,
      accountStatus: 'approved',
    } as never);

    await expect(
      authService.deleteCurrentAccount(signTestAccessToken(42), {
        password: 'current-password',
      }),
    ).resolves.toEqual({ message: 'ACCOUNT_DELETED' });
    expect(deleteUserAccountRecords).toHaveBeenCalledWith(prismaService, 42);
  });

  it('rejects account deletion when the password is wrong', async () => {
    const { authService, prismaService } = createService();
    const passwordHash = await makeTestPasswordHash('current-password');

    prismaService.user.findUnique.mockResolvedValue({
      id: 42,
      passwordHash,
      accountStatus: 'approved',
    } as never);

    await expect(
      authService.deleteCurrentAccount(signTestAccessToken(42), {
        password: 'wrong-password',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prismaService.$transaction).not.toHaveBeenCalled();
    expect(prismaService.user.update).not.toHaveBeenCalled();
  });

  it('rejects account deletion when the account is already deleted', async () => {
    const { authService, prismaService } = createService();

    prismaService.user.findUnique.mockResolvedValue({
      id: 42,
      passwordHash: await makeTestPasswordHash('current-password'),
      accountStatus: 'deleted',
    } as never);

    await expect(
      authService.deleteCurrentAccount(signTestAccessToken(42), {
        password: 'current-password',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prismaService.$transaction).not.toHaveBeenCalled();
  });

  it('rejects an existing access token after an account is removed', async () => {
    const { authService, prismaService } = createService();
    prismaService.user.findUnique.mockResolvedValue({
      id: 42,
      accountStatus: 'removed',
    } as never);

    await expect(
      authService.getCurrentUser(signTestAccessToken(42)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('caches permissions across lookups and re-queries after invalidation', async () => {
    const { authService, prismaService } = createService();
    const token = signTestAccessToken(42);

    prismaService.user.findUnique.mockResolvedValue({
      id: 42,
      familyName: 'A',
      givenName: 'B',
      name: 'A B',
      email: 'a@b.c',
      emailVerified: true,
      accountStatus: 'approved',
      restaurantId: 1,
      restaurant: { id: 1, name: 'S', address: 'x', photoObjectKey: null },
      jobRole: null,
      birthday: null,
      profilePhoto: null,
      phone: null,
      address: null,
      userLevel: 0,
      preferredLanguage: 'fr',
    } as never);
    prismaService.userRole.findMany.mockResolvedValue([
      {
        role: {
          rolePermissions: [{ permission: { key: 'training.material.read' } }],
        },
      },
    ] as never);

    await authService.getCurrentUser(token);
    await authService.getCurrentUser(token);
    // The expensive permission join runs once; the second lookup hits the cache.
    expect(prismaService.userRole.findMany).toHaveBeenCalledTimes(1);

    authService.invalidateUserPermissions(42);
    await authService.getCurrentUser(token);
    expect(prismaService.userRole.findMany).toHaveBeenCalledTimes(2);
  });

  it('sweeps expired permission entries on its interval, keeping fresh ones', () => {
    jest.useFakeTimers();
    try {
      const { authService } = createService();
      const cache = (
        authService as unknown as {
          permissionsCache: Map<
            number,
            { permissions: string[]; expiresAt: number }
          >;
        }
      ).permissionsCache;
      cache.set(1, { permissions: [], expiresAt: Date.now() - 1 });
      cache.set(2, { permissions: [], expiresAt: Date.now() + 1000 * 60 * 60 });

      authService.onModuleInit();
      jest.advanceTimersByTime(1000 * 60 * 5);

      expect(cache.has(1)).toBe(false);
      expect(cache.has(2)).toBe(true);

      authService.onModuleDestroy();
    } finally {
      jest.useRealTimers();
    }
  });

  describe('getAccessTokenSubject', () => {
    it('returns the user id of a validly signed, unexpired token', () => {
      const { authService } = createService();

      expect(authService.getAccessTokenSubject(signTestAccessToken(42))).toBe(
        42,
      );
    });

    it('returns undefined instead of throwing for a forged signature', () => {
      const { authService } = createService();
      const [payload] = signTestAccessToken(42).split('.');

      expect(
        authService.getAccessTokenSubject(`${payload}.forged-signature`),
      ).toBeUndefined();
    });

    it('returns undefined for an expired token', () => {
      const { authService } = createService();
      const payload = Buffer.from(
        JSON.stringify({ sub: 42, exp: Math.floor(Date.now() / 1000) - 10 }),
      ).toString('base64url');
      const signature = createHmac('sha256', TEST_AUTH_TOKEN_SECRET)
        .update(payload)
        .digest('base64url');

      expect(
        authService.getAccessTokenSubject(`${payload}.${signature}`),
      ).toBeUndefined();
    });

    it.each([undefined, '', 'not-a-token'])(
      'returns undefined for missing or malformed input (%p)',
      (token) => {
        const { authService } = createService();

        expect(authService.getAccessTokenSubject(token)).toBeUndefined();
      },
    );
  });
});
