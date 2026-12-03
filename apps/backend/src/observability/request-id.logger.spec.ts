import { runWithRequestContext } from './request-context';
import { RequestIdLogger } from './request-id.logger';

describe('RequestIdLogger', () => {
  let stdoutSpy: jest.SpyInstance;

  beforeEach(() => {
    stdoutSpy = jest
      .spyOn(process.stdout, 'write')
      .mockImplementation(() => true);
  });

  afterEach(() => {
    stdoutSpy.mockRestore();
  });

  function output(): string {
    return stdoutSpy.mock.calls
      .map((call: unknown[]) => String(call[0]))
      .join('');
  }

  it('tags log lines emitted inside a request with the request id', () => {
    const logger = new RequestIdLogger({ colors: false });

    runWithRequestContext({ requestId: 'req-abc-12345' }, () => {
      logger.log('hello', 'OrdersService');
    });

    expect(output()).toContain('[OrdersService] [req:req-abc-12345]');
    expect(output()).toContain('hello');
  });

  it('tags log lines that have no explicit context', () => {
    const logger = new RequestIdLogger({ colors: false });

    runWithRequestContext({ requestId: 'req-abc-12345' }, () => {
      logger.log('no context here');
    });

    expect(output()).toContain('[req:req-abc-12345]');
  });

  it('leaves log lines outside a request untouched', () => {
    const logger = new RequestIdLogger({ colors: false });

    logger.log('background job', 'WorkerService');

    expect(output()).toContain('[WorkerService]');
    expect(output()).not.toContain('req:');
  });
});
