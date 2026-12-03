import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';

import { AuthService } from '../auth/auth.service';
import { parseBearerToken } from '../auth/auth-token.utils';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { INVENTORY_PERMISSIONS, RequirePermissions } from '../auth/permissions';
import {
  CreateAdjustmentDto,
  CreatePurchaseDto,
  OfficeYearQueryDto,
  PurchasesQueryDto,
  SaveWithdrawalsDto,
  UpdatePurchaseDto,
} from './dto/office-inventory.dto';
import type {
  AdjustmentResult,
  OverviewResult,
  PurchaseItem,
  SavedCellsResult,
  WithdrawalsResult,
} from './inventory-bureau.types';
import { InventoryOverviewService } from './inventory-overview.service';
import { InventoryPurchasesService } from './inventory-purchases.service';
import { InventoryWithdrawalsService } from './inventory-withdrawals.service';

/** Office inventory tabs: overview, purchases, monthly withdrawals, stocktake. */
@Controller('inventory/bureau')
@UseGuards(PermissionGuard)
@RequirePermissions(INVENTORY_PERMISSIONS.manageBureau)
export class InventoryBureauController {
  constructor(
    private readonly authService: AuthService,
    private readonly overviewService: InventoryOverviewService,
    private readonly withdrawalsService: InventoryWithdrawalsService,
    private readonly purchasesService: InventoryPurchasesService,
  ) {}

  @Get('overview')
  getOverview(@Query() query: OfficeYearQueryDto): Promise<OverviewResult> {
    return this.overviewService.getOverview(query.supplierId, query.year);
  }

  @Get('withdrawals')
  getWithdrawals(
    @Query() query: OfficeYearQueryDto,
  ): Promise<WithdrawalsResult> {
    return this.withdrawalsService.getYear(query.supplierId, query.year);
  }

  @Put('withdrawals')
  async saveWithdrawals(
    @Headers('authorization') authorization: string | undefined,
    @Body() dto: SaveWithdrawalsDto,
  ): Promise<SavedCellsResult> {
    const userId = await this.resolveUserId(authorization);
    return this.withdrawalsService.saveCells(dto.supplierId, dto.cells, userId);
  }

  @Get('purchases')
  listPurchases(@Query() query: PurchasesQueryDto): Promise<PurchaseItem[]> {
    return this.purchasesService.list(
      query.supplierId,
      query.year,
      query.productId,
    );
  }

  @Post('purchases')
  async createPurchase(
    @Headers('authorization') authorization: string | undefined,
    @Body() dto: CreatePurchaseDto,
  ): Promise<PurchaseItem> {
    return this.purchasesService.create(
      dto,
      await this.resolveUserId(authorization),
    );
  }

  @Patch('purchases/:id')
  async updatePurchase(
    @Headers('authorization') authorization: string | undefined,
    @Param('id') id: string,
    @Body() dto: UpdatePurchaseDto,
  ): Promise<PurchaseItem> {
    return this.purchasesService.update(
      id,
      dto,
      await this.resolveUserId(authorization),
    );
  }

  @Delete('purchases/:id')
  removePurchase(
    @Param('id') id: string,
  ): Promise<{ success: true; id: string }> {
    return this.purchasesService.remove(id);
  }

  @Post('adjustments')
  async createAdjustment(
    @Headers('authorization') authorization: string | undefined,
    @Body() dto: CreateAdjustmentDto,
  ): Promise<AdjustmentResult> {
    return this.purchasesService.adjust(
      dto,
      await this.resolveUserId(authorization),
    );
  }

  private async resolveUserId(
    authorization: string | undefined,
  ): Promise<number> {
    const user = await this.authService.getCurrentUser(
      parseBearerToken(authorization),
    );
    return user.id;
  }
}
