import { Readable } from 'stream';
import sharp from 'sharp';
import { StorePhotoVariantService } from './store-photo-variant.service';
import { createNoisyJpeg } from './image-fixtures.testspec';

type StoredObject = { buffer: Buffer; mimeType: string };

function createService(objects: Record<string, StoredObject>) {
  const mediaService = {
    getFileMetadata: jest.fn((key: string) =>
      Promise.resolve({
        mimeType: objects[key].mimeType,
        size: objects[key].buffer.length,
      }),
    ),
    getFile: jest.fn((key: string) =>
      Promise.resolve({
        stream: Readable.from([objects[key].buffer]),
        mimeType: objects[key].mimeType,
        size: objects[key].buffer.length,
      }),
    ),
  };

  return {
    mediaService,
    service: new StorePhotoVariantService(mediaService as never),
  };
}

describe('StorePhotoVariantService', () => {
  let bigPhoto: Buffer;

  beforeAll(async () => {
    bigPhoto = await createNoisyJpeg(3000, 2000);
  });

  it('serves a web-sized variant of an oversized original', async () => {
    const { service } = createService({
      'stores/photos/a.jpg': { buffer: bigPhoto, mimeType: 'image/jpeg' },
    });

    const variant = await service.getVariant('stores/photos/a.jpg');

    expect(variant).not.toBeNull();
    expect(variant!.mimeType).toBe('image/jpeg');
    expect(variant!.buffer.length).toBeLessThan(bigPhoto.length / 3);
    expect((await sharp(variant!.buffer).metadata()).width).toBe(1280);
  });

  it('computes each photo once and then answers from memory', async () => {
    const { mediaService, service } = createService({
      'stores/photos/a.jpg': { buffer: bigPhoto, mimeType: 'image/jpeg' },
    });

    const first = await service.getVariant('stores/photos/a.jpg');
    const second = await service.getVariant('stores/photos/a.jpg');

    expect(second).toBe(first);
    expect(mediaService.getFile).toHaveBeenCalledTimes(1);
  });

  it('coalesces a store full of simultaneous requests into one conversion', async () => {
    const { mediaService, service } = createService({
      'stores/photos/a.jpg': { buffer: bigPhoto, mimeType: 'image/jpeg' },
    });

    const results = await Promise.all(
      Array.from({ length: 25 }, () =>
        service.getVariant('stores/photos/a.jpg'),
      ),
    );

    expect(mediaService.getFile).toHaveBeenCalledTimes(1);
    expect(new Set(results).size).toBe(1);
  });

  it('streams already-small originals untouched (no variant, no download)', async () => {
    const small = await sharp(await createNoisyJpeg(200, 150))
      .jpeg({ quality: 40 })
      .toBuffer();
    expect(small.length).toBeLessThan(300 * 1024);
    const { mediaService, service } = createService({
      'stores/photos/small.jpg': { buffer: small, mimeType: 'image/jpeg' },
    });

    expect(await service.getVariant('stores/photos/small.jpg')).toBeNull();
    expect(mediaService.getFile).not.toHaveBeenCalled();
  });

  it.each(['video/mp4', 'image/gif', 'application/pdf'])(
    'leaves %s objects to the normal streaming path',
    async (mimeType) => {
      const { mediaService, service } = createService({
        'stores/photos/x.bin': { buffer: bigPhoto, mimeType },
      });

      expect(await service.getVariant('stores/photos/x.bin')).toBeNull();
      expect(mediaService.getFile).not.toHaveBeenCalled();
    },
  );

  it('falls back to the original when the bytes cannot be decoded', async () => {
    const garbage = Buffer.alloc(400 * 1024, 7);
    const { service } = createService({
      'stores/photos/bad.jpg': { buffer: garbage, mimeType: 'image/jpeg' },
    });

    await expect(
      service.getVariant('stores/photos/bad.jpg'),
    ).resolves.toBeNull();
  });

  it('does not retry a conversion that already failed on every request', async () => {
    const garbage = Buffer.alloc(400 * 1024, 7);
    const { mediaService, service } = createService({
      'stores/photos/bad.jpg': { buffer: garbage, mimeType: 'image/jpeg' },
    });

    await service.getVariant('stores/photos/bad.jpg');
    await service.getVariant('stores/photos/bad.jpg');

    expect(mediaService.getFile).toHaveBeenCalledTimes(1);
  });

  it('stays within its memory budget by evicting the least recently used photo', async () => {
    const objects: Record<string, StoredObject> = {};
    for (let index = 0; index < 4; index += 1) {
      objects[`stores/photos/p${index}.jpg`] = {
        buffer: bigPhoto,
        mimeType: 'image/jpeg',
      };
    }
    const { mediaService, service } = createService(objects);
    const probe = await service.getVariant('stores/photos/p0.jpg');
    // Budget fits ~2 variants, so a third evicts the first.
    const tight = new StorePhotoVariantService(mediaService as never, {
      maxCacheBytes: probe!.buffer.length * 2 + 1,
    });
    mediaService.getFile.mockClear();

    await tight.getVariant('stores/photos/p0.jpg');
    await tight.getVariant('stores/photos/p1.jpg');
    await tight.getVariant('stores/photos/p2.jpg');
    await tight.getVariant('stores/photos/p0.jpg');

    expect(mediaService.getFile).toHaveBeenCalledTimes(4);
  });
});
