import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Patch,
  Post,
} from '@nestjs/common';
import { Audit, actorFromSessionResult } from '../audit/audit.decorator';
import { ThrottleByAccount } from '../throttle/throttle-presets';
import {
  AuthService,
  type AuthUser,
  type AuthSessionResponse,
  type ForgotPasswordResponse,
  type RegisterResponse,
} from './auth.service';
import { AcceptInvitationDto } from './dto/accept-invitation.dto';
import { ChangeCurrentPasswordDto } from './dto/change-current-password.dto';
import { DeleteAccountDto } from './dto/delete-account.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { LogoutDto } from './dto/logout.dto';
import { RegisterDto } from './dto/register.dto';
import { RefreshSessionDto } from './dto/refresh-session.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { UpdateCurrentUserDto } from './dto/update-current-user.dto';
import { parseBearerToken } from './auth-token.utils';
import { Public } from './decorators/public.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @ThrottleByAccount({ perAccount: 5, perAddress: 30 })
  @Post('login')
  @Audit({
    action: 'auth.login',
    capture: ['email'],
    actorFromResult: actorFromSessionResult,
  })
  login(@Body() loginDto: LoginDto): Promise<AuthSessionResponse> {
    return this.authService.login(loginDto);
  }

  @Public()
  @ThrottleByAccount({ perAccount: 3, perAddress: 30 })
  @Post('register')
  @Audit({
    action: 'auth.register',
    capture: ['email'],
    actorFromResult: actorFromSessionResult,
  })
  register(@Body() registerDto: RegisterDto): Promise<RegisterResponse> {
    return this.authService.register(registerDto);
  }

  @Public()
  @Post('refresh')
  refresh(@Body() dto: RefreshSessionDto): Promise<AuthSessionResponse> {
    return this.authService.refresh(dto.refreshToken);
  }

  @Public()
  @Post('accept-invitation')
  @Audit({
    action: 'auth.invitation.accept',
    actorFromResult: actorFromSessionResult,
  })
  acceptInvitation(
    @Body() dto: AcceptInvitationDto,
  ): Promise<AuthSessionResponse> {
    return this.authService.acceptInvitation(dto);
  }

  @Public()
  @ThrottleByAccount({ perAccount: 3, perAddress: 10 })
  @Post('forgot-password')
  @Audit({ action: 'auth.password.forgot', capture: ['email'] })
  forgotPassword(
    @Body() dto: ForgotPasswordDto,
  ): Promise<ForgotPasswordResponse> {
    return this.authService.forgotPassword(dto);
  }

  @Public()
  @ThrottleByAccount({ perAccount: 5, perAddress: 10 })
  @Post('reset-password')
  @Audit({ action: 'auth.password.reset' })
  resetPassword(
    @Body() dto: ResetPasswordDto,
  ): Promise<{ message: 'PASSWORD_RESET' }> {
    return this.authService.resetPassword(dto);
  }

  @Get('me')
  getMe(@Headers('authorization') authorization?: string): Promise<AuthUser> {
    return this.authService.getCurrentUser(parseBearerToken(authorization));
  }

  @Post('me')
  postMe(@Headers('authorization') authorization?: string): Promise<AuthUser> {
    return this.authService.getCurrentUser(parseBearerToken(authorization));
  }

  @Patch('me')
  updateMe(
    @Headers('authorization') authorization: string | undefined,
    @Body() dto: UpdateCurrentUserDto,
  ): Promise<AuthUser> {
    return this.authService.updateCurrentUser(
      parseBearerToken(authorization),
      dto,
    );
  }

  @Patch('me/password')
  @Audit({ action: 'auth.password.change' })
  changeCurrentPassword(
    @Headers('authorization') authorization: string | undefined,
    @Body() dto: ChangeCurrentPasswordDto,
  ): Promise<{ message: 'PASSWORD_CHANGED' }> {
    return this.authService.changeCurrentPassword(
      parseBearerToken(authorization),
      dto,
    );
  }

  @Delete('me')
  @Audit({ action: 'auth.account.delete' })
  deleteMe(
    @Headers('authorization') authorization: string | undefined,
    @Body() dto: DeleteAccountDto,
  ): Promise<{ message: 'ACCOUNT_DELETED' }> {
    return this.authService.deleteCurrentAccount(
      parseBearerToken(authorization),
      dto,
    );
  }

  @Public()
  @Post('logout')
  async logout(@Body() dto: LogoutDto): Promise<{ message: 'LOGGED_OUT' }> {
    await this.authService.logout(dto.refreshToken);
    return { message: 'LOGGED_OUT' };
  }
}
