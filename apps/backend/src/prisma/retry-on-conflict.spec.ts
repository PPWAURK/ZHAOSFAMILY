import { Prisma } from '@prisma/client';
import { retryOnConflict } from './retry-on-conflict';

function knownError(code: string): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('boom', {
    code,
    clientVersion: 'test',
  });
}

describe('retryOnConflict', () => {
  it('returns the result without retrying when the first attempt works', async () => {
    const operation = jest.fn().mockResolvedValue('ok');

    await expect(retryOnConflict(operation)).resolves.toBe('ok');
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it.each(['P2002', 'P2034'])(
    'retries once when the first attempt fails with %s',
    async (code) => {
      const operation = jest
        .fn()
        .mockRejectedValueOnce(knownError(code))
        .mockResolvedValueOnce('ok');

      await expect(retryOnConflict(operation)).resolves.toBe('ok');
      expect(operation).toHaveBeenCalledTimes(2);
    },
  );

  it('rethrows when the retry also hits the conflict', async () => {
    const error = knownError('P2034');
    const operation = jest.fn().mockRejectedValue(error);

    await expect(retryOnConflict(operation)).rejects.toBe(error);
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it('does not retry unrelated Prisma errors', async () => {
    const error = knownError('P2000');
    const operation = jest.fn().mockRejectedValue(error);

    await expect(retryOnConflict(operation)).rejects.toBe(error);
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it('does not retry errors that are not Prisma errors', async () => {
    const error = new Error('network');
    const operation = jest.fn().mockRejectedValue(error);

    await expect(retryOnConflict(operation)).rejects.toBe(error);
    expect(operation).toHaveBeenCalledTimes(1);
  });
});
