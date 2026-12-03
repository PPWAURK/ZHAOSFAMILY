import { forwardRef, Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { InventoryBureauController } from './inventory-bureau.controller';
import { InventoryController } from './inventory.controller';
import { InventoryOfficeCatalogService } from './inventory-office-catalog.service';
import { InventoryOverviewService } from './inventory-overview.service';
import { InventoryPurchasesService } from './inventory-purchases.service';
import { InventoryRecordsService } from './inventory-records.service';
import { InventoryWithdrawalsService } from './inventory-withdrawals.service';
import { InventoryService } from './inventory.service';

@Module({
  imports: [PrismaModule, forwardRef(() => AuthModule)],
  controllers: [InventoryController, InventoryBureauController],
  providers: [
    InventoryService,
    InventoryRecordsService,
    InventoryOfficeCatalogService,
    InventoryOverviewService,
    InventoryWithdrawalsService,
    InventoryPurchasesService,
  ],
})
export class InventoryModule {}
