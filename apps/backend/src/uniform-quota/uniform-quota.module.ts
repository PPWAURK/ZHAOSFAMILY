import { forwardRef, Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { UniformQuotaAdminController } from './uniform-quota-admin.controller';
import { UniformQuotaAdminService } from './uniform-quota-admin.service';
import { UniformQuotaController } from './uniform-quota.controller';
import { UniformQuotaService } from './uniform-quota.service';

@Module({
  imports: [PrismaModule, forwardRef(() => AuthModule)],
  controllers: [UniformQuotaController, UniformQuotaAdminController],
  providers: [UniformQuotaService, UniformQuotaAdminService],
  exports: [UniformQuotaService],
})
export class UniformQuotaModule {}
