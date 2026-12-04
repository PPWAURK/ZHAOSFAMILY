import { Body, Controller, Get, Put, Query, UseGuards } from '@nestjs/common';

import { PermissionGuard } from '../auth/guards/permission.guard';
import { INVENTORY_PERMISSIONS, RequirePermissions } from '../auth/permissions';
import {
  SaveUniformHeadcountDto,
  SaveUniformRulesDto,
  UniformOverviewQueryDto,
} from './dto/uniform-quota.dto';
import { UniformQuotaAdminService } from './uniform-quota-admin.service';
import type { UniformOverview } from './uniform-quota.types';

/** Uniform quota tab of the office inventory page. */
@Controller('inventory/bureau/uniforms')
@UseGuards(PermissionGuard)
@RequirePermissions(INVENTORY_PERMISSIONS.manageBureau)
export class UniformQuotaAdminController {
  constructor(private readonly adminService: UniformQuotaAdminService) {}

  @Get()
  getOverview(
    @Query() query: UniformOverviewQueryDto,
  ): Promise<UniformOverview> {
    return this.adminService.getOverview(query.year);
  }

  @Put('rules')
  saveRules(@Body() dto: SaveUniformRulesDto): Promise<{ success: true }> {
    return this.adminService.saveRules(dto);
  }

  @Put('headcounts')
  saveHeadcount(
    @Body() dto: SaveUniformHeadcountDto,
  ): Promise<{ success: true }> {
    return this.adminService.saveHeadcount(dto);
  }
}
