import { Body, Controller, Get, Put, Req, UseGuards } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/authenticated-request';
import { PermissionGuard } from '../../auth/guards/permission.guard';
import { EXAM_PERMISSIONS, RequirePermissions } from '../../auth/permissions';
import { UpdateExamAccessDto } from './dto/update-exam-access.dto';
import {
  ExamAccessSettingsService,
  type ExamAccessSettingsView,
} from './exam-access-settings.service';

@Controller('exam-bank/access')
@UseGuards(PermissionGuard)
@RequirePermissions(EXAM_PERMISSIONS.manageBank)
export class ExamAccessController {
  constructor(private readonly settings: ExamAccessSettingsService) {}

  @Get()
  get(): Promise<ExamAccessSettingsView> {
    return this.settings.get();
  }

  @Put()
  update(
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateExamAccessDto,
  ): Promise<ExamAccessSettingsView> {
    return this.settings.update(dto, request.user!.id);
  }
}
