import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { readFile, unlink } from 'fs/promises';
import * as path from 'path';
import type { Readable } from 'stream';
import { fixMojibakeFileName } from './media-filename.utils';
import { MinioService } from '../minio/minio.service';
import {
  isOptimizableImageMime,
  optimizeImage,
  type OptimizedImage,
} from './image-optimizer';
import {
  STORE_PHOTO_FOLDER,
  STORE_PHOTO_JPEG_QUALITY,
  STORE_PHOTO_MAX_DIMENSION,
  STORE_PHOTO_MAX_SOURCE_BYTES,
} from './store-photo.constants';

export type UploadedMedia = {
  success: true;
  originalName: string;
  mimeType: string;
  size: number;
  bucket: string;
  folder: string;
  objectKey: string;
};

export type UploadMediaOptions = {
  folder?: string;
};

export type MediaFile = {
  stream: Readable;
  mimeType: string;
  size: number;
};

export type MediaFileMetadata = {
  mimeType: string;
  size: number;
};

function sanitizeFolder(folder: string | undefined): string {
  if (!folder) {
    return 'uploads';
  }

  const segments = folder
    .split('/')
    .map((segment) => segment.trim())
    .filter(Boolean)
    .map((segment) => segment.replace(/[^a-zA-Z0-9_-]/g, '-'))
    .filter(Boolean);

  return segments.length > 0 ? segments.join('/') : 'uploads';
}

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(private readonly minioService: MinioService) {}

  async upload(
    file: Express.Multer.File,
    options: UploadMediaOptions = {},
  ): Promise<UploadedMedia> {
    const originalName = fixMojibakeFileName(file.originalname || '');
    const now = new Date();
    const folder = sanitizeFolder(options.folder);
    const optimized = await this.optimizeStorePhoto(file, folder);
    const ext = optimized ? '.jpg' : path.extname(originalName);
    const objectKey = [
      folder,
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      `${randomUUID()}${ext}`,
    ].join('/');

    const result = optimized
      ? await this.uploadOptimized(file, objectKey, optimized)
      : file.path
        ? await this.uploadTemporaryFile(file, objectKey)
        : await this.minioService.uploadFile({
            objectKey,
            buffer: file.buffer,
            mimeType: file.mimetype,
          });

    return {
      success: true,
      originalName,
      mimeType: optimized ? optimized.mimeType : file.mimetype,
      size: optimized ? optimized.buffer.length : file.size,
      bucket: result.bucket,
      folder,
      objectKey: result.objectKey,
    };
  }

  /**
   * Store photos are shown to every employee on launch, so raw camera originals
   * (10-15 MB) are re-encoded to a web-sized JPEG. Returns null when the upload
   * is not a store photo, or cannot be decoded; the original is then stored as-is.
   */
  private async optimizeStorePhoto(
    file: Express.Multer.File,
    folder: string,
  ): Promise<OptimizedImage | null> {
    if (
      folder !== STORE_PHOTO_FOLDER ||
      !isOptimizableImageMime(file.mimetype) ||
      file.size > STORE_PHOTO_MAX_SOURCE_BYTES
    ) {
      return null;
    }

    try {
      const input = file.path ? await readFile(file.path) : file.buffer;

      return await optimizeImage(input, {
        maxDimension: STORE_PHOTO_MAX_DIMENSION,
        quality: STORE_PHOTO_JPEG_QUALITY,
      });
    } catch (error) {
      this.logger.warn(
        `Storing ${file.originalname} unoptimized, could not decode it: ${String(error)}`,
      );
      return null;
    }
  }

  private async uploadOptimized(
    file: Express.Multer.File,
    objectKey: string,
    optimized: OptimizedImage,
  ): Promise<{ bucket: string; objectKey: string }> {
    try {
      return await this.minioService.uploadFile({
        objectKey,
        buffer: optimized.buffer,
        mimeType: optimized.mimeType,
      });
    } finally {
      if (file.path) {
        await unlink(file.path).catch(() => undefined);
      }
    }
  }

  private async uploadTemporaryFile(
    file: Express.Multer.File,
    objectKey: string,
  ): Promise<{ bucket: string; objectKey: string }> {
    try {
      return await this.minioService.uploadFilePath({
        objectKey,
        filePath: file.path,
        mimeType: file.mimetype,
      });
    } finally {
      await unlink(file.path).catch(() => undefined);
    }
  }

  async getSignedUrl(
    objectKey: string,
    expirySeconds: number,
    responseHeaders?: Record<string, string>,
  ): Promise<string> {
    return this.minioService.getPresignedGetUrl(
      objectKey,
      expirySeconds,
      responseHeaders,
    );
  }

  async getFile(objectKey: string): Promise<MediaFile> {
    const metadata = await this.getFileMetadata(objectKey);
    const stream = await this.minioService.getFileStream(objectKey);

    return {
      stream,
      mimeType: metadata.mimeType,
      size: metadata.size,
    };
  }

  async getFileRange(
    objectKey: string,
    start: number,
    end: number,
  ): Promise<MediaFile> {
    const metadata = await this.getFileMetadata(objectKey);
    const safeEnd = Math.min(end, metadata.size - 1);
    const length = safeEnd - start + 1;
    const stream = await this.minioService.getPartialFileStream(
      objectKey,
      start,
      length,
    );

    return {
      stream,
      mimeType: metadata.mimeType,
      size: metadata.size,
    };
  }

  async getFileMetadata(objectKey: string): Promise<MediaFileMetadata> {
    const stat = await this.minioService.statObject(objectKey);
    const metaData = (stat.metaData ?? {}) as Record<string, unknown>;
    const contentType = metaData['content-type'] ?? metaData['Content-Type'];

    return {
      mimeType:
        typeof contentType === 'string'
          ? contentType
          : 'application/octet-stream',
      size: stat.size,
    };
  }

  async deleteFile(objectKey: string): Promise<void> {
    await this.minioService.removeObject(objectKey);
  }
}
