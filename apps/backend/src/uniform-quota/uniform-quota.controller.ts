import { Controller, Get, Headers, Query } from '@nestjs/common';

import { parseBearerToken } from '../auth/auth-token.utils';
import { AuthService } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { UniformStoreQueryDto } from './dto/uniform-quota.dto';
import { UniformQuotaService } from './uniform-quota.service';
import type { UniformStoreStatus } from './uniform-quota.types';

/** What the ordering screens show: the remaining pieces of one's own store. */
@Controller('uniform-quota')
export class UniformQuotaController {
  constructor(
    private readonly authService: AuthService,
    private readonly quotaService: UniformQuotaService,
    private readonly prismaService: PrismaService,
  ) {}

  @Get('store')
  async getStore(
    @Headers('authorization') authorization: string | undefined,
    @Query() query: UniformStoreQueryDto,
  ): Promise<UniformStoreStatus> {
    const user = await this.authService.getCurrentUser(
      parseBearerToken(authorization),
    );
    const edited = await this.findOwnOrder(query.orderId, user.restaurantId);
    return this.quotaService.getStoreStatus(
      user.restaurantId,
      edited?.createdAt ?? new Date(),
      edited?.id,
    );
  }

  private async findOwnOrder(
    orderId: number | undefined,
    restaurantId: number,
  ): Promise<{ id: number; createdAt: Date } | null> {
    if (orderId === undefined) return null;
    return this.prismaService.purchaseOrder.findFirst({
      where: { id: orderId, restaurantId },
      select: { id: true, createdAt: true },
    });
  }
}
