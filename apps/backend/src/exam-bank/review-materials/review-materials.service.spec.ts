import {
  BadRequestException,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import {
  REVIEW_MATERIAL_MAX_BYTES,
  REVIEW_MATERIAL_URL_TTL_SECONDS,
} from '../exam-bank.constants';
import { partial } from '../spec-helpers.testspec';
import {
  isPdfUpload,
  ReviewMaterialsService,
} from './review-materials.service';

const NOW = new Date('2026-12-08T10:00:00Z');

function materialRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    title: 'Hygiène',
    description: null,
    bucket: 'b',
    objectKey: 'exam-review-materials/2026/12/x.pdf',
    originalName: 'Hygiène.pdf',
    sizeBytes: 10,
    uploadedByUserId: 1,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function buildService() {
  const prisma = {
    examReviewMaterial: {
      create: jest.fn().mockResolvedValue(materialRow()),
      findMany: jest.fn().mockResolvedValue([materialRow()]),
      findUnique: jest.fn().mockResolvedValue(materialRow()),
      update: jest.fn().mockResolvedValue(materialRow({ title: 'New' })),
      delete: jest.fn().mockResolvedValue(materialRow()),
    },
  };
  const media = {
    upload: jest.fn().mockResolvedValue({
      bucket: 'b',
      objectKey: 'exam-review-materials/2026/12/x.pdf',
      originalName: 'Hygiène.pdf',
    }),
    getSignedUrl: jest.fn().mockResolvedValue('https://signed.example/x'),
    deleteFile: jest.fn().mockResolvedValue(undefined),
  };
  const service = new ReviewMaterialsService(prisma as never, media as never);
  return { service, prisma, media };
}

const file = (overrides: Partial<Express.Multer.File> = {}) =>
  ({
    mimetype: 'application/pdf',
    originalname: 'Hygiène.pdf',
    size: 10,
    buffer: Buffer.from('x'),
    ...overrides,
  }) as Express.Multer.File;

describe('isPdfUpload', () => {
  it('accepts the PDF mime type or a .pdf name sent as octet-stream', () => {
    expect(isPdfUpload(file())).toBe(true);
    expect(
      isPdfUpload(
        file({ mimetype: 'application/octet-stream', originalname: 'a.PDF' }),
      ),
    ).toBe(true);
  });

  it('rejects other files', () => {
    expect(
      isPdfUpload(file({ mimetype: 'image/png', originalname: 'a.png' })),
    ).toBe(false);
  });
});

describe('ReviewMaterialsService', () => {
  it('requires a file', async () => {
    const { service } = buildService();
    await expect(service.create(undefined, {}, 1)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects non-PDF uploads without storing them', async () => {
    const { service, media } = buildService();
    await expect(
      service.create(
        file({ mimetype: 'image/png', originalname: 'a.png' }),
        {},
        1,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(media.upload).not.toHaveBeenCalled();
  });

  it('rejects files over the size limit', async () => {
    const { service } = buildService();
    await expect(
      service.create(file({ size: REVIEW_MATERIAL_MAX_BYTES + 1 }), {}, 1),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
  });

  it('stores the PDF and defaults the title to the file name', async () => {
    const { service, prisma, media } = buildService();
    const view = await service.create(file(), { description: '  ' }, 7);
    expect(media.upload).toHaveBeenCalledWith(
      partial({ mimetype: 'application/pdf' }),
      { folder: 'exam-review-materials' },
    );
    expect(prisma.examReviewMaterial.create).toHaveBeenCalledWith({
      data: partial({
        title: 'Hygiène',
        description: null,
        uploadedByUserId: 7,
      }),
    });
    expect(view).not.toHaveProperty('objectKey');
    expect(view.createdAt).toBe(NOW.toISOString());
  });

  it('lists materials newest first', async () => {
    const { service, prisma } = buildService();
    await expect(service.list()).resolves.toHaveLength(1);
    expect(prisma.examReviewMaterial.findMany).toHaveBeenCalledWith({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  });

  it('returns a short-lived inline view URL', async () => {
    const { service, media } = buildService();
    await expect(service.getViewUrl(1)).resolves.toEqual({
      url: 'https://signed.example/x',
      expiresInSeconds: REVIEW_MATERIAL_URL_TTL_SECONDS,
    });
    expect(media.getSignedUrl).toHaveBeenCalledWith(
      'exam-review-materials/2026/12/x.pdf',
      REVIEW_MATERIAL_URL_TTL_SECONDS,
      { 'response-content-disposition': 'inline' },
    );
  });

  it('answers 404 for an unknown material', async () => {
    const { service, prisma } = buildService();
    prisma.examReviewMaterial.findUnique.mockResolvedValue(null);
    await expect(service.getViewUrl(9)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('updates only the provided fields and clears a null description', async () => {
    const { service, prisma } = buildService();
    await service.update(1, { description: null });
    expect(prisma.examReviewMaterial.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { description: null },
    });
  });

  it('deletes the row and its stored file', async () => {
    const { service, prisma, media } = buildService();
    await service.remove(1);
    expect(prisma.examReviewMaterial.delete).toHaveBeenCalledWith({
      where: { id: 1 },
    });
    expect(media.deleteFile).toHaveBeenCalledWith(
      'exam-review-materials/2026/12/x.pdf',
    );
  });

  it('still succeeds when the stored file cannot be deleted', async () => {
    const { service, media } = buildService();
    media.deleteFile.mockRejectedValue(new Error('storage down'));
    await expect(service.remove(1)).resolves.toBeUndefined();
  });
});
