import sharp from 'sharp';
import { isOptimizableImageMime, optimizeImage } from './image-optimizer';
import {
  createNoisyJpeg,
  createTransparentPng,
} from './image-fixtures.testspec';

const LIMITS = { maxDimension: 1280, quality: 80 };

describe('optimizeImage', () => {
  it('shrinks a large phone photo to the max dimension and a fraction of the bytes', async () => {
    const original = await createNoisyJpeg(3000, 2000);

    const result = await optimizeImage(original, LIMITS);
    const meta = await sharp(result.buffer).metadata();

    expect(result.mimeType).toBe('image/jpeg');
    expect(meta.width).toBe(1280);
    expect(meta.height).toBe(853);
    expect(result.buffer.length).toBeLessThan(original.length / 3);
  });

  it('never enlarges an image that is already small', async () => {
    const original = await createNoisyJpeg(400, 300);

    const result = await optimizeImage(original, LIMITS);
    const meta = await sharp(result.buffer).metadata();

    expect([meta.width, meta.height]).toEqual([400, 300]);
  });

  it('bakes the EXIF rotation in so the photo is upright without the tag', async () => {
    // 600x400 stored sideways with orientation 6 => displays as 400x600.
    const original = await createNoisyJpeg(600, 400, { orientation: 6 });

    const result = await optimizeImage(original, LIMITS);
    const meta = await sharp(result.buffer).metadata();

    expect([meta.width, meta.height]).toEqual([400, 600]);
    expect(meta.orientation).toBeUndefined();
  });

  it('flattens transparency onto white instead of producing a black photo', async () => {
    const result = await optimizeImage(
      await createTransparentPng(64, 64),
      LIMITS,
    );
    const { data, info } = await sharp(result.buffer)
      .raw()
      .toBuffer({ resolveWithObject: true });

    expect(info.channels).toBe(3);
    // 50% red over white is a light pink, never near-black.
    expect(data[0]).toBeGreaterThan(200);
    expect(data[1]).toBeGreaterThan(100);
  });

  it('rejects data that is not an image', async () => {
    await expect(
      optimizeImage(Buffer.from('definitely not an image'), LIMITS),
    ).rejects.toThrow();
  });
});

describe('isOptimizableImageMime', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])('accepts %s', (mime) => {
    expect(isOptimizableImageMime(mime)).toBe(true);
  });

  it.each(['image/gif', 'application/pdf', 'video/mp4', '', undefined])(
    'leaves %p alone',
    (mime) => {
      expect(isOptimizableImageMime(mime)).toBe(false);
    },
  );
});
