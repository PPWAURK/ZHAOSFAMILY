import sharp from 'sharp';

type FixtureOptions = {
  /** EXIF orientation tag, e.g. 6 = rotated 90deg (a phone held upright). */
  orientation?: number;
  hasAlpha?: boolean;
};

/**
 * A noisy (so it does not compress to nothing) image like a real phone photo.
 * Test-only: shared by the media specs.
 */
export async function createNoisyJpeg(
  width: number,
  height: number,
  options: FixtureOptions = {},
): Promise<Buffer> {
  const pipeline = sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 128, g: 128, b: 128 },
      noise: { type: 'gaussian', mean: 128, sigma: 60 },
    },
  }).jpeg({ quality: 95 });

  return options.orientation
    ? pipeline.withMetadata({ orientation: options.orientation }).toBuffer()
    : pipeline.toBuffer();
}

export async function createTransparentPng(
  width: number,
  height: number,
): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 255, g: 0, b: 0, alpha: 0.5 },
    },
  })
    .png()
    .toBuffer();
}
