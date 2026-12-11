import type { Request, Response } from 'express';
import { EventEmitter } from 'node:events';
import type { Readable } from 'stream';
import { ForbiddenException } from '@nestjs/common';
import { MediaController } from './media.controller';

function createResponseMock(): Response & {
  destroyed: boolean;
  end: jest.Mock;
  setHeader: jest.Mock;
  status: jest.Mock;
} {
  const response = Object.assign(new EventEmitter(), {
    destroyed: false,
    end: jest.fn(),
    setHeader: jest.fn(),
    status: jest.fn().mockReturnThis(),
  });

  return response as unknown as Response & {
    destroyed: boolean;
    end: jest.Mock;
    setHeader: jest.Mock;
    status: jest.Mock;
  };
}

function createStreamMock(): Readable & {
  destroy: jest.Mock;
  pipe: jest.Mock;
} {
  return Object.assign(new EventEmitter(), {
    destroy: jest.fn(),
    destroyed: false,
    pipe: jest.fn(),
  }) as unknown as Readable & { destroy: jest.Mock; pipe: jest.Mock };
}

function createRequest(range?: string): Request {
  return {
    headers: {
      authorization: 'Bearer test-token',
      ...(range ? { range } : {}),
    },
  } as Request;
}

describe('MediaController', () => {
  function createController() {
    const mediaService = {
      getFile: jest.fn(),
      getFileMetadata: jest.fn(),
      getFileRange: jest.fn(),
      getSignedUrl: jest.fn(),
    };
    const authService = {
      getCurrentUser: jest.fn().mockResolvedValue({ id: 1 }),
    };
    // Default: no optimized variant, so existing tests exercise raw streaming.
    const storePhotoVariants = {
      getVariant: jest.fn().mockResolvedValue(null),
    };
    const controller = new MediaController(
      mediaService as never,
      authService as never,
      storePhotoVariants as never,
    );

    return { authService, controller, mediaService, storePhotoVariants };
  }

  it('allows browser media tags to embed full file responses cross-origin', async () => {
    const { controller, mediaService } = createController();
    const response = createResponseMock();
    const stream = createStreamMock();

    mediaService.getFileMetadata.mockResolvedValue({
      mimeType: 'image/jpeg',
      size: 123,
    });
    mediaService.getFile.mockResolvedValue({
      mimeType: 'image/jpeg',
      size: 123,
      stream,
    });

    await controller.getFile(
      'suppliers/products/photo.jpg',
      undefined,
      createRequest(),
      response,
    );

    expect(response.setHeader).toHaveBeenCalledWith(
      'Cross-Origin-Resource-Policy',
      'cross-origin',
    );
    expect(response.setHeader).toHaveBeenCalledWith('Content-Length', '123');
    expect(stream.pipe).toHaveBeenCalledWith(response);
  });

  it('serves store photos without requiring a session', async () => {
    const { controller, mediaService } = createController();
    const response = createResponseMock();
    const stream = createStreamMock();

    mediaService.getFileMetadata.mockResolvedValue({
      mimeType: 'image/jpeg',
      size: 123,
    });
    mediaService.getFile.mockResolvedValue({
      mimeType: 'image/jpeg',
      size: 123,
      stream,
    });

    await controller.getPublicStorePhoto(
      { objectKey: 'stores/photos/2026/07/store.jpg' },
      { headers: {} } as Request,
      response,
    );

    expect(stream.pipe).toHaveBeenCalledWith(response);
  });

  it('serves the optimized variant of a store photo with long-lived cache headers', async () => {
    const { controller, mediaService, storePhotoVariants } = createController();
    const response = createResponseMock();
    const end = jest.fn();
    Object.assign(response, { end });
    const buffer = Buffer.from('optimized-bytes');
    storePhotoVariants.getVariant.mockResolvedValue({
      buffer,
      mimeType: 'image/jpeg',
    });

    await controller.getPublicStorePhoto(
      { objectKey: 'stores/photos/2026/07/huge.jpeg' },
      { headers: {} } as Request,
      response,
    );

    expect(storePhotoVariants.getVariant).toHaveBeenCalledWith(
      'stores/photos/2026/07/huge.jpeg',
    );
    expect(response.setHeader).toHaveBeenCalledWith(
      'Content-Type',
      'image/jpeg',
    );
    expect(response.setHeader).toHaveBeenCalledWith(
      'Content-Length',
      String(buffer.length),
    );
    expect(response.setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      'public, max-age=86400',
    );
    expect(response.setHeader).toHaveBeenCalledWith(
      'Cross-Origin-Resource-Policy',
      'cross-origin',
    );
    expect(end).toHaveBeenCalledWith(buffer);
    expect(mediaService.getFile).not.toHaveBeenCalled();
  });

  it('lets clients cache store photos that are streamed as-is', async () => {
    const { controller, mediaService } = createController();
    const response = createResponseMock();
    const stream = createStreamMock();
    mediaService.getFileMetadata.mockResolvedValue({
      mimeType: 'image/jpeg',
      size: 123,
    });
    mediaService.getFile.mockResolvedValue({
      mimeType: 'image/jpeg',
      size: 123,
      stream,
    });

    await controller.getPublicStorePhoto(
      { objectKey: 'stores/photos/2026/07/small.jpg' },
      { headers: {} } as Request,
      response,
    );

    expect(response.setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      'public, max-age=86400',
    );
    expect(stream.pipe).toHaveBeenCalledWith(response);
  });

  it('does not cache authenticated file responses publicly', async () => {
    const { controller, mediaService } = createController();
    const response = createResponseMock();
    const stream = createStreamMock();
    mediaService.getFileMetadata.mockResolvedValue({
      mimeType: 'image/jpeg',
      size: 123,
    });
    mediaService.getFile.mockResolvedValue({
      mimeType: 'image/jpeg',
      size: 123,
      stream,
    });

    await controller.getFile(
      'suppliers/products/photo.jpg',
      undefined,
      createRequest(),
      response,
    );

    expect(response.setHeader).not.toHaveBeenCalledWith(
      'Cache-Control',
      expect.stringContaining('public'),
    );
  });

  it('destroys the upstream object stream when the client disconnects', async () => {
    const { controller, mediaService } = createController();
    const response = createResponseMock();
    const stream = createStreamMock();

    mediaService.getFileMetadata.mockResolvedValue({
      mimeType: 'video/mp4',
      size: 1_000_000,
    });
    mediaService.getFile.mockResolvedValue({
      mimeType: 'video/mp4',
      size: 1_000_000,
      stream,
    });

    await controller.getPublicStorePhoto(
      { objectKey: 'stores/photos/2026/09/video.mp4' },
      { headers: {} } as Request,
      response,
    );

    response.emit('close');

    expect(stream.destroy).toHaveBeenCalledTimes(1);
  });

  it('destroys an upstream stream obtained after the client disconnected', async () => {
    const { controller, mediaService } = createController();
    const response = createResponseMock();
    const stream = createStreamMock();
    response.destroyed = true;

    mediaService.getFileMetadata.mockResolvedValue({
      mimeType: 'video/mp4',
      size: 1_000_000,
    });
    mediaService.getFile.mockResolvedValue({
      mimeType: 'video/mp4',
      size: 1_000_000,
      stream,
    });

    await controller.getPublicStorePhoto(
      { objectKey: 'stores/photos/2026/09/video.mp4' },
      { headers: {} } as Request,
      response,
    );

    expect(stream.destroy).toHaveBeenCalledTimes(1);
    expect(stream.pipe).not.toHaveBeenCalled();
  });

  it('does not expose non-store objects through the public media route', async () => {
    const { controller, mediaService } = createController();
    const response = createResponseMock();

    await expect(
      controller.getPublicStorePhoto(
        { objectKey: 'training/2026/07/video.mp4' },
        { headers: {} } as Request,
        response,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(mediaService.getFileMetadata).not.toHaveBeenCalled();
  });

  it('returns a presigned URL and its expiry without exposing the session token', async () => {
    const { controller, mediaService } = createController();
    mediaService.getSignedUrl.mockResolvedValue(
      'https://acct.r2.cloudflarestorage.com/company-private-files/training/video.mp4?X-Amz-Signature=abc',
    );

    const before = Date.now();
    const result = await controller.signFile({
      objectKey: 'training/2026/07/uuid.mp4',
    });
    const after = Date.now();

    expect(mediaService.getSignedUrl).toHaveBeenCalledWith(
      'training/2026/07/uuid.mp4',
      60 * 60 * 4,
    );
    expect(result.url).toContain('X-Amz-Signature');
    expect(result.url).not.toContain('token=');

    const expiresAtMs = new Date(result.expiresAt).getTime();
    expect(expiresAtMs).toBeGreaterThanOrEqual(before + 60 * 60 * 4 * 1000);
    expect(expiresAtMs).toBeLessThanOrEqual(after + 60 * 60 * 4 * 1000);
  });

  it('denies inspection report signatures without the inspection read permission', async () => {
    const { authService, controller, mediaService } = createController();
    authService.getCurrentUser.mockResolvedValue({ id: 1, permissions: [] });

    await expect(
      controller.signFile(
        { objectKey: 'abc-inspections/reports/2026/07/report.pdf' },
        'Bearer test-token',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(mediaService.getSignedUrl).not.toHaveBeenCalled();
  });

  it('allows browser media tags to embed ranged file responses cross-origin', async () => {
    const { controller, mediaService } = createController();
    const response = createResponseMock();
    const stream = createStreamMock();

    mediaService.getFileMetadata.mockResolvedValue({
      mimeType: 'video/mp4',
      size: 100,
    });
    mediaService.getFileRange.mockResolvedValue({
      mimeType: 'video/mp4',
      size: 100,
      stream,
    });

    await controller.getFile(
      'training/video.mp4',
      undefined,
      createRequest('bytes=10-19'),
      response,
    );

    expect(response.status).toHaveBeenCalledWith(206);
    expect(response.setHeader).toHaveBeenCalledWith(
      'Cross-Origin-Resource-Policy',
      'cross-origin',
    );
    expect(response.setHeader).toHaveBeenCalledWith(
      'Content-Range',
      'bytes 10-19/100',
    );
    expect(response.setHeader).toHaveBeenCalledWith('Content-Length', '10');
    expect(stream.pipe).toHaveBeenCalledWith(response);
  });
});
