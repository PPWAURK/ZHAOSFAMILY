// Lark Bitable–compatible record API for the n8n review pipeline. Paths and
// response envelopes mirror /open-apis/bitable/v1/apps/:app/tables/:table/records/*
// so the existing n8n client only swaps its base URL and token.
import {
  Body,
  Controller,
  HttpCode,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../../auth/decorators/public.decorator';
import { ReviewsPipelineTokenGuard } from '../guards/reviews-pipeline-token.guard';
import {
  PipelineBatchCreateDto,
  PipelineBatchUpdateDto,
  PipelineSearchDto,
} from '../dto/pipeline.dto';
import {
  PipelineRecordsService,
  type SearchPage,
} from './pipeline-records.service';
import type { LarkRecord } from './record-codec';

type LarkEnvelope<T> = { code: 0; msg: 'success'; data: T };
const ok = <T>(data: T): LarkEnvelope<T> => ({ code: 0, msg: 'success', data });

@Public()
@SkipThrottle()
@UseGuards(ReviewsPipelineTokenGuard)
@Controller('google-reviews/pipeline/tables/:table/records')
export class PipelineController {
  constructor(private readonly recordsService: PipelineRecordsService) {}

  @Post('search')
  @HttpCode(200)
  async search(
    @Param('table') table: string,
    @Query('page_size') pageSize: string | undefined,
    @Query('page_token') pageToken: string | undefined,
    @Body() dto: PipelineSearchDto,
  ): Promise<LarkEnvelope<SearchPage>> {
    return ok(
      await this.recordsService.search(table, {
        conditions: dto.filter?.conditions,
        fieldNames: dto.field_names,
        pageSize: pageSize ? Number(pageSize) : undefined,
        pageToken,
      }),
    );
  }

  @Post('batch_create')
  @HttpCode(200)
  async batchCreate(
    @Param('table') table: string,
    @Body() dto: PipelineBatchCreateDto,
  ): Promise<LarkEnvelope<{ records: LarkRecord[] }>> {
    return ok({
      records: await this.recordsService.batchCreate(table, dto.records),
    });
  }

  @Post('batch_update')
  @HttpCode(200)
  async batchUpdate(
    @Param('table') table: string,
    @Body() dto: PipelineBatchUpdateDto,
  ): Promise<LarkEnvelope<{ records: LarkRecord[] }>> {
    return ok({
      records: await this.recordsService.batchUpdate(table, dto.records),
    });
  }
}
