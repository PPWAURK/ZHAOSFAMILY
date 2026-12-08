import { ForbiddenException } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/authenticated-request';
import { ReviewMaterialsController } from './review-materials.controller';

function requestWith(permissions: string[]): AuthenticatedRequest {
  return { user: { id: 3, permissions } } as unknown as AuthenticatedRequest;
}

function buildController() {
  const materials = {
    list: jest.fn().mockResolvedValue([]),
    getViewUrl: jest.fn().mockResolvedValue({ url: 'u', expiresInSeconds: 1 }),
  };
  return {
    controller: new ReviewMaterialsController(materials as never),
    materials,
  };
}

describe('ReviewMaterialsController', () => {
  it('refuses users who are neither candidates nor examiners', () => {
    const { controller, materials } = buildController();
    expect(() => controller.list(requestWith([]))).toThrow(ForbiddenException);
    expect(() => controller.viewUrl(requestWith(['recipe.manage']), 1)).toThrow(
      ForbiddenException,
    );
    expect(materials.list).not.toHaveBeenCalled();
    expect(materials.getViewUrl).not.toHaveBeenCalled();
  });

  it('lets exam candidates list and open materials', async () => {
    const { controller, materials } = buildController();
    const candidate = requestWith(['exam.online.take']);
    await expect(controller.list(candidate)).resolves.toEqual([]);
    await controller.viewUrl(candidate, 4);
    expect(materials.getViewUrl).toHaveBeenCalledWith(4);
  });
});
