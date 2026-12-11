import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import type { Readable } from 'stream';
import { isOptimizableImageMime, optimizeImage } from './image-optimizer';
import { MediaService } from './media.service';
import {
  STORE_PHOTO_JPEG_QUALITY,
  STORE_PHOTO_MAX_DIMENSION,
  STORE_PHOTO_MAX_SOURCE_BYTES,
  STORE_PHOTO_PASSTHROUGH_MAX_BYTES,
} from './store-photo.constants';

export const STORE_PHOTO_VARIANT_OPTIONS = 'STORE_PHOTO_VARIANT_OPTIONS';

const DEFAULT_MAX_CACHE_BYTES = 32 * 1024 * 1024;

export type StorePhotoVariantOptions = {
  maxCacheBytes?: number;
};

export type StorePhotoVariant = {
  buffer: Buffer;
  mimeType: 'image/jpeg';
};

async function readAll(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];

  for await (const chunk of stream) {
    chunks.push(Buffer.from(chunk as Uint8Array));
  }

  return Buffer.concat(chunks);
}

/**
 * Serves web-sized versions of the (often multi-megabyte) store photos that
 * every client downloads on launch. Variants live in a small in-process LRU, so
 * each photo is converted once, not once per staff member.
 *
 * `null` always means "stream the original": it is already small, is not a
 * convertible image, could not be decoded, or would not get smaller.
 */
@Injectable()
export class StorePhotoVariantService {
  private readonly logger = new Logger(StorePhotoVariantService.name);
  // Map iteration order is insertion order: first key = least recently used.
  private readonly cache = new Map<string, StorePhotoVariant | null>();
  private readonly inFlight = new Map<
    string,
    Promise<StorePhotoVariant | null>
  >();
  private cachedBytes = 0;
  private readonly maxCacheBytes: number;

  constructor(
    private readonly mediaService: MediaService,
    @Optional()
    @Inject(STORE_PHOTO_VARIANT_OPTIONS)
    options?: StorePhotoVariantOptions,
  ) {
    this.maxCacheBytes = options?.maxCacheBytes ?? DEFAULT_MAX_CACHE_BYTES;
  }

  async getVariant(objectKey: string): Promise<StorePhotoVariant | null> {
    const metadata = await this.mediaService.getFileMetadata(objectKey);

    if (
      !isOptimizableImageMime(metadata.mimeType) ||
      metadata.size <= STORE_PHOTO_PASSTHROUGH_MAX_BYTES ||
      metadata.size > STORE_PHOTO_MAX_SOURCE_BYTES
    ) {
      return null;
    }

    // The size is part of the key so a replaced object can never serve stale bytes.
    const cacheKey = `${objectKey}:${metadata.size}`;

    if (this.cache.has(cacheKey)) {
      return this.touch(cacheKey);
    }

    const pending =
      this.inFlight.get(cacheKey) ??
      this.convert(cacheKey, objectKey, metadata.size).finally(() =>
        this.inFlight.delete(cacheKey),
      );
    this.inFlight.set(cacheKey, pending);

    return pending;
  }

  private touch(cacheKey: string): StorePhotoVariant | null {
    const variant = this.cache.get(cacheKey) ?? null;
    this.cache.delete(cacheKey);
    this.cache.set(cacheKey, variant);

    return variant;
  }

  private async convert(
    cacheKey: string,
    objectKey: string,
    originalSize: number,
  ): Promise<StorePhotoVariant | null> {
    let source: Buffer;

    try {
      source = await readAll(
        (await this.mediaService.getFile(objectKey)).stream,
      );
    } catch (error) {
      // Possibly transient (bucket hiccup): don't remember it, let the caller stream.
      this.logger.warn(`Could not read ${objectKey}: ${String(error)}`);
      return null;
    }

    try {
      const optimized = await optimizeImage(source, {
        maxDimension: STORE_PHOTO_MAX_DIMENSION,
        quality: STORE_PHOTO_JPEG_QUALITY,
      });
      const variant = optimized.buffer.length < originalSize ? optimized : null;
      this.remember(cacheKey, variant);

      return variant;
    } catch (error) {
      this.logger.warn(`Could not optimize ${objectKey}: ${String(error)}`);
      this.remember(cacheKey, null);

      return null;
    }
  }

  private remember(cacheKey: string, variant: StorePhotoVariant | null): void {
    const bytes = variant?.buffer.length ?? 0;

    if (bytes > this.maxCacheBytes) {
      return;
    }

    this.cache.set(cacheKey, variant);
    this.cachedBytes += bytes;

    for (const [key, evictable] of this.cache) {
      if (this.cachedBytes <= this.maxCacheBytes || key === cacheKey) {
        break;
      }
      this.cache.delete(key);
      this.cachedBytes -= evictable?.buffer.length ?? 0;
    }
  }
}
