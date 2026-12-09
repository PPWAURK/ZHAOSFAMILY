import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PipelineRecordsService } from './pipeline-records.service';

function createPrisma() {
  const googleReview = {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    count: jest.fn(),
    upsert: jest.fn(),
    update: jest.fn(),
  };
  return { googleReview };
}

describe('PipelineRecordsService', () => {
  it('pages search results with an id cursor and Lark-shaped items', async () => {
    const prisma = createPrisma();
    prisma.googleReview.findMany.mockResolvedValue([
      { id: 1, reviewKey: 'a', rating: 2 },
      { id: 2, reviewKey: 'b', rating: 1 },
      { id: 3, reviewKey: 'c', rating: 3 },
    ]);
    prisma.googleReview.count.mockResolvedValue(3);
    const service = new PipelineRecordsService(prisma as never);

    const page = await service.search('review_records', {
      pageSize: 2,
      fieldNames: ['review_key'],
      conditions: [
        { field_name: 'store_id', operator: 'is', value: ['ZHAO-001'] },
      ],
    });

    expect(page).toEqual({
      items: [
        { record_id: '1', fields: { review_key: 'a' } },
        { record_id: '2', fields: { review_key: 'b' } },
      ],
      has_more: true,
      page_token: '2',
      total: 3,
    });
    expect(prisma.googleReview.findMany).toHaveBeenCalledWith({
      where: { AND: [{ storeId: 'ZHAO-001' }] },
      orderBy: { id: 'asc' },
      take: 3,
    });
  });

  it('continues after the page token', async () => {
    const prisma = createPrisma();
    prisma.googleReview.findMany.mockResolvedValue([]);
    const service = new PipelineRecordsService(prisma as never);

    await service.search('review_records', { pageToken: '2' });

    expect(prisma.googleReview.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { AND: [{}, { id: { gt: 2 } }] } }),
    );
    expect(prisma.googleReview.count).not.toHaveBeenCalled();
  });

  it('creates idempotently by business key', async () => {
    const prisma = createPrisma();
    prisma.googleReview.upsert.mockImplementation(({ create }) =>
      Promise.resolve({ id: 9, ...create }),
    );
    const service = new PipelineRecordsService(prisma as never);

    const out = await service.batchCreate('review_records', [
      { fields: { review_key: 'ZHAO-001:x', rating: 1 } },
    ]);

    expect(prisma.googleReview.upsert).toHaveBeenCalledWith({
      where: { reviewKey: 'ZHAO-001:x' },
      create: { reviewKey: 'ZHAO-001:x', rating: 1 },
      update: { reviewKey: 'ZHAO-001:x', rating: 1 },
    });
    expect(out[0].record_id).toBe('9');
  });

  it('requires the business key', async () => {
    const service = new PipelineRecordsService(createPrisma() as never);

    await expect(
      service.batchCreate('review_records', [{ fields: { rating: 1 } }]),
    ).rejects.toThrow(BadRequestException);
  });

  it('updates by record id and reports missing records', async () => {
    const prisma = createPrisma();
    prisma.googleReview.findUnique
      .mockResolvedValueOnce({ id: 4 })
      .mockResolvedValueOnce(null);
    prisma.googleReview.update.mockResolvedValue({ id: 4, status: 'Traité' });
    const service = new PipelineRecordsService(prisma as never);

    await expect(
      service.batchUpdate('review_records', [
        { record_id: '4', fields: { status: 'Traité' } },
      ]),
    ).resolves.toEqual([{ record_id: '4', fields: { status: 'Traité' } }]);
    await expect(
      service.batchUpdate('review_records', [{ record_id: '5', fields: {} }]),
    ).rejects.toThrow(NotFoundException);
    await expect(
      service.batchUpdate('review_records', [{ record_id: 'x', fields: {} }]),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects unknown tables and empty batches', async () => {
    const service = new PipelineRecordsService(createPrisma() as never);
    await expect(service.search('users', {})).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.batchCreate('review_records', [])).rejects.toThrow(
      BadRequestException,
    );
  });
});
