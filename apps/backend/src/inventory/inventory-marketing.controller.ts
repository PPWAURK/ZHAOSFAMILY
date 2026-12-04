import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';

import { PermissionGuard } from '../auth/guards/permission.guard';
import { INVENTORY_PERMISSIONS, RequirePermissions } from '../auth/permissions';
import {
  CreateMarketingItemDto,
  MarketingMonthQueryDto,
  MarketingYearQueryDto,
  SaveMarketingCellsDto,
  UpdateMarketingItemDto,
} from './dto/marketing.dto';
import { InventoryMarketingService } from './inventory-marketing.service';
import type {
  MarketingItemView,
  MarketingMonthResult,
  MarketingYearResult,
} from './inventory-marketing.types';

/** Marketing expenses tab of the office inventory page. */
@Controller('inventory/bureau/marketing')
@UseGuards(PermissionGuard)
@RequirePermissions(INVENTORY_PERMISSIONS.manageBureau)
export class InventoryMarketingController {
  constructor(private readonly marketingService: InventoryMarketingService) {}

  @Get()
  getMonth(
    @Query() query: MarketingMonthQueryDto,
  ): Promise<MarketingMonthResult> {
    return this.marketingService.getMonth(query.month);
  }

  @Get('year')
  getYear(@Query() query: MarketingYearQueryDto): Promise<MarketingYearResult> {
    return this.marketingService.getYear(query.year);
  }

  @Post('items')
  createItem(@Body() dto: CreateMarketingItemDto): Promise<MarketingItemView> {
    return this.marketingService.createItem(dto);
  }

  @Patch('items/:id')
  updateItem(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateMarketingItemDto,
  ): Promise<MarketingItemView> {
    return this.marketingService.updateItem(id, dto);
  }

  @Delete('items/:id')
  removeItem(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ success: true; id: number }> {
    return this.marketingService.removeItem(id);
  }

  @Put('cells')
  saveCells(@Body() dto: SaveMarketingCellsDto): Promise<{ success: true }> {
    return this.marketingService.saveCells(dto);
  }
}
