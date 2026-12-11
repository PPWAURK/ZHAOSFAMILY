import { mkdtempSync, writeFileSync, existsSync } from 'fs';
import { tmpdir } from 'os';
import * as path from 'path';
import sharp from 'sharp';
import { MediaService } from './media.service';
import { createNoisyJpeg } from './image-fixtures.testspec';

function createService() {
  const minioService = {
    uploadFile: jest.fn((input: { objectKey: string }) =>
      Promise.resolve({ bucket: 'bucket', objectKey: input.objectKey }),
    ),
    uploadFilePath: jest.fn((input: { objectKey: string }) =>
      Promise.resolve({ bucket: 'bucket', objectKey: input.objectKey }),
    ),
  };

  return { minioService, service: new MediaService(minioService as never) };
}

function tempUpload(
  bytes: Buffer,
  originalname: string,
  mimetype: string,
): Express.Multer.File {
  const filePath = path.join(
    mkdtempSync(path.join(tmpdir(), 'media-')),
    originalname,
  );
  writeFileSync(filePath, bytes);

  return {
    originalname,
    mimetype,
    path: filePath,
    size: bytes.length,
  } as Express.Multer.File;
}

describe('MediaService.upload', () => {
  it('compresses store photos before they reach the bucket', async () => {
    const { minioService, service } = createService();
    const original = await createNoisyJpeg(3000, 2000);
    const file = tempUpload(original, 'IMG_0001.JPG', 'image/jpeg');

    const result = await service.upload(file, { folder: 'stores/photos' });

    const stored = minioService.uploadFile.mock.calls[0][0] as {
      buffer: Buffer;
      mimeType: string;
      objectKey: string;
    };
    expect(minioService.uploadFilePath).not.toHaveBeenCalled();
    expect(stored.mimeType).toBe('image/jpeg');
    expect(stored.objectKey).toMatch(/^stores\/photos\/\d{4}\/\d{2}\/.+\.jpg$/);
    expect(stored.buffer.length).toBeLessThan(original.length / 3);
    expect((await sharp(stored.buffer).metadata()).width).toBe(1280);
    expect(result.size).toBe(stored.buffer.length);
    expect(result.mimeType).toBe('image/jpeg');
    expect(existsSync(file.path)).toBe(false);
  });

  it('stores a png store photo as jpeg and says so in the result', async () => {
    const { minioService, service } = createService();
    const png = await sharp(await createNoisyJpeg(800, 600))
      .png()
      .toBuffer();

    const result = await service.upload(
      tempUpload(png, 'shop.png', 'image/png'),
      {
        folder: 'stores/photos',
      },
    );

    expect(result.objectKey.endsWith('.jpg')).toBe(true);
    expect(result.mimeType).toBe('image/jpeg');
    expect(minioService.uploadFile).toHaveBeenCalledTimes(1);
  });

  it('leaves uploads in other folders byte-for-byte untouched', async () => {
    const { minioService, service } = createService();
    const original = await createNoisyJpeg(3000, 2000);
    const file = tempUpload(original, 'cover.jpg', 'image/jpeg');

    const result = await service.upload(file, { folder: 'dashboard/news' });

    expect(minioService.uploadFile).not.toHaveBeenCalled();
    expect(minioService.uploadFilePath).toHaveBeenCalledTimes(1);
    expect(result.size).toBe(original.length);
  });

  it('keeps the original when a store photo cannot be decoded', async () => {
    const { minioService, service } = createService();
    const file = tempUpload(Buffer.alloc(2048, 7), 'broken.jpg', 'image/jpeg');

    const result = await service.upload(file, { folder: 'stores/photos' });

    expect(minioService.uploadFile).not.toHaveBeenCalled();
    expect(minioService.uploadFilePath).toHaveBeenCalledTimes(1);
    expect(result.objectKey.endsWith('.jpg')).toBe(true);
    expect(existsSync(file.path)).toBe(false);
  });
});
