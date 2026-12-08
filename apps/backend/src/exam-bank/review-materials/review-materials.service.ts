import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import type { ExamReviewMaterial } from '@prisma/client';
import { MediaService } from '../../media/media.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  REVIEW_MATERIAL_MAX_BYTES,
  REVIEW_MATERIAL_URL_TTL_SECONDS,
  REVIEW_MATERIALS_FOLDER,
} from '../exam-bank.constants';
import type {
  CreateReviewMaterialDto,
  UpdateReviewMaterialDto,
} from './dto/review-material.dto';
import {
  toReviewMaterialView,
  type ReviewMaterialView,
  type ReviewMaterialViewUrl,
} from './review-material.view';

const PDF_MIME_TYPE = 'application/pdf';
const MAX_TITLE_LENGTH = 200;

/** Browsers sometimes send PDFs as octet-stream: fall back to the extension. */
export function isPdfUpload(file: {
  mimetype: string;
  originalname: string;
}): boolean {
  if (file.mimetype === PDF_MIME_TYPE) return true;
  return file.originalname.toLowerCase().endsWith('.pdf');
}

function titleFromFileName(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, '').trim();
  return (base || fileName).slice(0, MAX_TITLE_LENGTH);
}

/** PDF review materials: examiners upload, candidates read online. */
@Injectable()
export class ReviewMaterialsService {
  private readonly logger = new Logger(ReviewMaterialsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mediaService: MediaService,
  ) {}

  async create(
    file: Express.Multer.File | undefined,
    dto: CreateReviewMaterialDto,
    userId: number,
  ): Promise<ReviewMaterialView> {
    if (!file) throw new BadRequestException('REVIEW_FILE_REQUIRED');
    if (!isPdfUpload(file))
      throw new BadRequestException('REVIEW_FILE_TYPE_NOT_ALLOWED');
    if (file.size > REVIEW_MATERIAL_MAX_BYTES)
      throw new PayloadTooLargeException('REVIEW_FILE_TOO_LARGE');

    const uploaded = await this.mediaService.upload(
      { ...file, mimetype: PDF_MIME_TYPE },
      { folder: REVIEW_MATERIALS_FOLDER },
    );
    const row = await this.prisma.examReviewMaterial.create({
      data: {
        title: dto.title?.trim() || titleFromFileName(uploaded.originalName),
        description: dto.description?.trim() || null,
        bucket: uploaded.bucket,
        objectKey: uploaded.objectKey,
        originalName: uploaded.originalName,
        sizeBytes: file.size,
        uploadedByUserId: userId,
      },
    });
    return toReviewMaterialView(row);
  }

  async list(): Promise<ReviewMaterialView[]> {
    const rows = await this.prisma.examReviewMaterial.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return rows.map(toReviewMaterialView);
  }

  async getViewUrl(id: number): Promise<ReviewMaterialViewUrl> {
    const material = await this.findOrThrow(id);
    const url = await this.mediaService.getSignedUrl(
      material.objectKey,
      REVIEW_MATERIAL_URL_TTL_SECONDS,
      { 'response-content-disposition': 'inline' },
    );
    return { url, expiresInSeconds: REVIEW_MATERIAL_URL_TTL_SECONDS };
  }

  async update(
    id: number,
    dto: UpdateReviewMaterialDto,
  ): Promise<ReviewMaterialView> {
    await this.findOrThrow(id);
    const row = await this.prisma.examReviewMaterial.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() || null }
          : {}),
      },
    });
    return toReviewMaterialView(row);
  }

  async remove(id: number): Promise<void> {
    const material = await this.findOrThrow(id);
    await this.prisma.examReviewMaterial.delete({ where: { id } });
    await this.mediaService
      .deleteFile(material.objectKey)
      .catch((error: unknown) =>
        this.logger.warn(
          `Review material ${id}: stored file not deleted (${String(error)})`,
        ),
      );
  }

  private async findOrThrow(id: number): Promise<ExamReviewMaterial> {
    const material = await this.prisma.examReviewMaterial.findUnique({
      where: { id },
    });
    if (!material) throw new NotFoundException('REVIEW_MATERIAL_NOT_FOUND');
    return material;
  }
}
