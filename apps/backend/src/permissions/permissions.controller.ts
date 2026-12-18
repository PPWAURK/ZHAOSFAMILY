import { Audit } from '../audit/audit.decorator';
import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from '../auth/auth.service';
import type { AuthenticatedRequest } from '../auth/authenticated-request';
import { parseBearerToken } from '../auth/auth-token.utils';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { RequirePermissions, SYSTEM_PERMISSIONS } from '../auth/permissions';
import { UpdateUserApprovalDto } from './dto/update-user-approval.dto';
import { UpdateUserJobRoleDto } from './dto/update-user-job-role.dto';
import { UpdateUserRolesDto } from './dto/update-user-roles.dto';
import { UpdateManagedRestaurantsDto } from './dto/update-managed-restaurants.dto';
import { SendEmployeeInvitationDto } from './dto/send-employee-invitation.dto';
import { PermissionsService } from './permissions.service';
import type {
  ManageableRestaurantItem,
  PermissionRoleItem,
  PermissionUserItem,
} from './permissions.types';

@Controller('permissions')
export class PermissionsController {
  constructor(
    private readonly permissionsService: PermissionsService,
    private readonly authService: AuthService,
  ) {}

  @Get('users')
  @UseGuards(PermissionGuard)
  @RequirePermissions(SYSTEM_PERMISSIONS.managePermissions)
  listUsers(): Promise<PermissionUserItem[]> {
    return this.permissionsService.listUsers();
  }

  @Get('users/approvals')
  async listApprovableUsers(
    @Headers('authorization') authorization: string | undefined,
  ): Promise<PermissionUserItem[]> {
    const viewer = await this.authService.getCurrentUser(
      parseBearerToken(authorization),
    );

    return this.permissionsService.listApprovableUsers(viewer);
  }

  @Get('restaurants/manageable')
  async listManageableRestaurants(
    @Headers('authorization') authorization: string | undefined,
  ): Promise<ManageableRestaurantItem[]> {
    const viewer = await this.authService.getCurrentUser(
      parseBearerToken(authorization),
    );

    return this.permissionsService.listManageableRestaurants(viewer);
  }

  @Post('invitations')
  @Audit({
    action: 'user.invite',
    capture: ['email', 'jobRole', 'language'],
  })
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  async sendEmployeeInvitation(
    @Headers('authorization') authorization: string | undefined,
    @Body() dto: SendEmployeeInvitationDto,
  ): Promise<{ message: 'INVITATION_SENT' }> {
    const viewer = await this.authService.getCurrentUser(
      parseBearerToken(authorization),
    );

    await this.permissionsService.sendEmployeeInvitation(viewer, dto);

    return { message: 'INVITATION_SENT' };
  }

  @Patch('users/:id/roles')
  @Audit({
    action: 'user.roles.update',
    targetType: 'user',
    capture: ['roleNames'],
  })
  @UseGuards(PermissionGuard)
  @RequirePermissions(SYSTEM_PERMISSIONS.managePermissions)
  updateUserRoles(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserRolesDto,
  ): Promise<PermissionUserItem> {
    return this.permissionsService.updateUserRoles(
      request.user!.id,
      id,
      dto.roleNames,
    );
  }

  @Patch('users/:id/job-role')
  @Audit({
    action: 'user.job_role.update',
    targetType: 'user',
    capture: ['jobRole'],
  })
  async updateUserJobRole(
    @Headers('authorization') authorization: string | undefined,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserJobRoleDto,
  ): Promise<PermissionUserItem> {
    const viewer = await this.authService.getCurrentUser(
      parseBearerToken(authorization),
    );

    return this.permissionsService.updateUserJobRole(viewer, id, dto.jobRole);
  }

  @Patch('users/:id/managed-restaurants')
  @Audit({
    action: 'user.managed_restaurants.update',
    targetType: 'user',
    capture: ['restaurantIds'],
  })
  @UseGuards(PermissionGuard)
  @RequirePermissions(SYSTEM_PERMISSIONS.managePermissions)
  updateManagedRestaurants(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateManagedRestaurantsDto,
  ): Promise<PermissionUserItem> {
    return this.permissionsService.updateManagedRestaurants(
      id,
      dto.restaurantIds,
    );
  }

  @Patch('users/:id/approval')
  @Audit({
    action: 'user.approval.update',
    targetType: 'user',
    capture: ['accountStatus', 'restaurantId', 'jobRole'],
  })
  async updateUserApproval(
    @Headers('authorization') authorization: string | undefined,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserApprovalDto,
  ): Promise<PermissionUserItem | { message: 'EMPLOYEE_DELETED' }> {
    const viewer = await this.authService.getCurrentUser(
      parseBearerToken(authorization),
    );

    return this.permissionsService.updateUserApproval(viewer, id, dto);
  }

  @Delete('users/:id')
  @Audit({ action: 'user.delete', targetType: 'user' })
  async removeUser(
    @Headers('authorization') authorization: string | undefined,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ message: 'EMPLOYEE_DELETED' }> {
    const viewer = await this.authService.getCurrentUser(
      parseBearerToken(authorization),
    );

    return this.permissionsService.removeUser(viewer, id);
  }

  @Get('roles')
  @UseGuards(PermissionGuard)
  @RequirePermissions(SYSTEM_PERMISSIONS.managePermissions)
  listRoles(): Promise<PermissionRoleItem[]> {
    return this.permissionsService.listRoles();
  }
}
