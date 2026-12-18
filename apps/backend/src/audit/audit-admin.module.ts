import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AuditController } from './audit.controller';
import { AuditQueryService } from './audit-query.service';

/** Read side of the audit log. Kept apart from AuditModule so the global
 * write side never depends on AuthModule (PermissionGuard needs AuthService). */
@Module({
  imports: [AuthModule],
  controllers: [AuditController],
  providers: [AuditQueryService],
})
export class AuditAdminModule {}
