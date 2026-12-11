import sharp from 'sharp';

const OPTIMIZABLE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export type ImageOptimizationLimits = {
  maxDimension: number;
  quality: number;
};

export type OptimizedImage = {
  buffer: Buffer;
  mimeType: 'image/jpeg';
};

/** Formats we can safely re-encode. GIFs (animation) and others are left alone. */
export function isOptimizableImageMime(mimeType: string | undefined): boolean {
  return mimeType !== undefined && OPTIMIZABLE_MIME_TYPES.has(mimeType);
}

/**
 * Re-encodes a photo as a web-sized JPEG: EXIF rotation baked in, transparency
 * flattened onto white, never enlarged, and metadata (including GPS) dropped.
 * Rejects when the bytes are not a decodable image.
 */
export async function optimizeImage(
  input: Buffer,
  limits: ImageOptimizationLimits,
): Promise<OptimizedImage> {
  const buffer = await sharp(input)
    .rotate()
    .flatten({ background: '#ffffff' })
    .resize({
      width: limits.maxDimension,
      height: limits.maxDimension,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .jpeg({ quality: limits.quality, progressive: true })
    .toBuffer();

  return { buffer, mimeType: 'image/jpeg' };
}
