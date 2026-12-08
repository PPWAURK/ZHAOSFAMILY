import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import multer from 'multer';
import type { AuthenticatedRequest } from '../../auth/authenticated-request';
import { PermissionGuard } from '../../auth/guards/permission.guard';
import {
  EXAM_PERMISSIONS,
  RequireAnyPermissions,
} from '../../auth/permissions';
import { canTakeExams } from '../access/exam-access';
import { REVIEW_MATERIAL_MAX_BYTES } from '../exam-bank.constants';
import {
  CreateReviewMaterialDto,
  UpdateReviewMaterialDto,
} from './dto/review-material.dto';
import type {
  ReviewMaterialView,
  ReviewMaterialViewUrl,
} from './review-material.view';
import { ReviewMaterialsService } from './review-materials.service';

// Multer stops just above the limit so the service can answer REVIEW_FILE_TOO_LARGE.
const UPLOAD_HARD_LIMIT_BYTES = REVIEW_MATERIAL_MAX_BYTES + 1;

/** Candidates read; examiners and question-bank admins manage. */
@Controller('exams/review-materials')
export class ReviewMaterialsController {
  constructor(private readonly materials: ReviewMaterialsService) {}

  private assertOpen(request: AuthenticatedRequest): void {
    if (!canTakeExams(request.user!.permissions ?? []))
      throw new ForbiddenException('EXAM_ONLINE_LOCKED');
  }

  @Get()
  list(@Req() request: AuthenticatedRequest): Promise<ReviewMaterialView[]> {
    this.assertOpen(request);
    return this.materials.list();
  }

  @Get(':id/view-url')
  viewUrl(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ReviewMaterialViewUrl> {
    this.assertOpen(request);
    return this.materials.getViewUrl(id);
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequireAnyPermissions(
    EXAM_PERMISSIONS.manageSessions,
    EXAM_PERMISSIONS.manageBank,
  )
  @UseInterceptors(
    FileInterceptor('file', {
      storage: multer.memoryStorage(),
      limits: { fileSize: UPLOAD_HARD_LIMIT_BYTES },
    }),
  )
  create(
    @Req() request: AuthenticatedRequest,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() dto: CreateReviewMaterialDto,
  ): Promise<ReviewMaterialView> {
    return this.materials.create(file, dto, request.user!.id);
  }

  @Patch(':id')
  @UseGuards(PermissionGuard)
  @RequireAnyPermissions(
    EXAM_PERMISSIONS.manageSessions,
    EXAM_PERMISSIONS.manageBank,
  )
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateReviewMaterialDto,
  ): Promise<ReviewMaterialView> {
    return this.materials.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(PermissionGuard)
  @RequireAnyPermissions(
    EXAM_PERMISSIONS.manageSessions,
    EXAM_PERMISSIONS.manageBank,
  )
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.materials.remove(id);
  }
}
