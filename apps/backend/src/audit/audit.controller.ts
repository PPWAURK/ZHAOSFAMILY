import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { RequirePermissions, SYSTEM_PERMISSIONS } from '../auth/permissions';
import { AuditQueryService, type AuditLogPage } from './audit-query.service';
import { ListAuditLogsQueryDto } from './dto/list-audit-logs-query.dto';

/** Read-only. There is deliberately no way to edit or delete audit rows. */
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly auditQueryService: AuditQueryService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermissions(SYSTEM_PERMISSIONS.managePermissions)
  list(@Query() query: ListAuditLogsQueryDto): Promise<AuditLogPage> {
    return this.auditQueryService.list(query);
  }
}
