import {
  ArgumentsHost,
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import { AllExceptionsFilter } from './all-exceptions.filter';

jest.mock('@sentry/nestjs', () => ({
  captureException: jest.fn(),
}));

interface FakeResponse {
  headersSent: boolean;
  status: jest.Mock;
  json: jest.Mock;
  getHeader: jest.Mock;
}

function createHost(
  options: { headersSent?: boolean; requestId?: string } = {},
) {
  const response: FakeResponse = {
    headersSent: options.headersSent ?? false,
    status: jest.fn(),
    json: jest.fn(),
    getHeader: jest.fn((name: string) =>
      name.toLowerCase() === 'x-request-id' ? options.requestId : undefined,
    ),
  };
  response.status.mockReturnValue(response);
  const request = { method: 'POST', url: '/api/orders?token=secret' };
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request,
    }),
  } as unknown as ArgumentsHost;

  return { host, response };
}

describe('AllExceptionsFilter', () => {
  let loggerError: jest.SpyInstance;

  beforeEach(() => {
    loggerError = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    jest.mocked(Sentry.captureException).mockClear();
  });

  afterEach(() => {
    loggerError.mockRestore();
  });

  describe('client errors (4xx)', () => {
    it('keeps the exact response body Nest would have produced', () => {
      const { host, response } = createHost();
      const exception = new BadRequestException(['name must be a string']);

      new AllExceptionsFilter().catch(exception, host);

      expect(response.status).toHaveBeenCalledWith(400);
      expect(response.json).toHaveBeenCalledWith(exception.getResponse());
    });

    it('wraps a plain-string HttpException like the Nest default', () => {
      const { host, response } = createHost();

      new AllExceptionsFilter().catch(
        new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS),
        host,
      );

      expect(response.status).toHaveBeenCalledWith(429);
      expect(response.json).toHaveBeenCalledWith({
        statusCode: 429,
        message: 'Too many requests',
      });
    });

    it('does not report expected client errors to Sentry or the error log', () => {
      const { host } = createHost();

      new AllExceptionsFilter().catch(new ForbiddenException(), host);

      expect(Sentry.captureException).not.toHaveBeenCalled();
      expect(loggerError).not.toHaveBeenCalled();
    });
  });

  describe('server errors (5xx)', () => {
    it('hides internals of an unknown error and returns the request id', () => {
      const { host, response } = createHost({ requestId: 'req-500-abcdef' });
      const boom = new Error(
        'connect ECONNREFUSED 127.0.0.1:3307 (mysql://root:pw@db)',
      );

      new AllExceptionsFilter().catch(boom, host);

      expect(response.status).toHaveBeenCalledWith(500);
      expect(response.json).toHaveBeenCalledWith({
        statusCode: 500,
        message: 'Internal server error',
        requestId: 'req-500-abcdef',
      });
      expect(JSON.stringify(response.json.mock.calls)).not.toContain(
        'mysql://',
      );
    });

    it('logs the stack with request id, method and path but no query string', () => {
      const { host } = createHost({ requestId: 'req-500-abcdef' });
      const boom = new Error('kaboom');

      new AllExceptionsFilter().catch(boom, host);

      expect(loggerError).toHaveBeenCalledTimes(1);
      const [message, stack] = loggerError.mock.calls[0] as [string, string];
      expect(message).toContain('req-500-abcdef');
      expect(message).toContain('POST /api/orders');
      expect(message).not.toContain('token=secret');
      expect(stack).toBe(boom.stack);
    });

    it('reports the original error to Sentry', () => {
      const { host } = createHost({ requestId: 'req-500-abcdef' });
      const boom = new Error('kaboom');

      new AllExceptionsFilter().catch(boom, host);

      expect(Sentry.captureException).toHaveBeenCalledWith(boom, {
        tags: { request_id: 'req-500-abcdef' },
      });
    });

    it('treats an explicit 5xx HttpException as a server error', () => {
      const { host, response } = createHost({ requestId: 'req-500-abcdef' });
      const exception = new InternalServerErrorException('db down');

      new AllExceptionsFilter().catch(exception, host);

      expect(response.status).toHaveBeenCalledWith(500);
      expect(response.json).toHaveBeenCalledWith({
        statusCode: 500,
        message: 'Internal server error',
        requestId: 'req-500-abcdef',
      });
      expect(Sentry.captureException).toHaveBeenCalledWith(exception, {
        tags: { request_id: 'req-500-abcdef' },
      });
    });

    it('still answers when no request id is available', () => {
      const { host, response } = createHost();

      new AllExceptionsFilter().catch(new Error('kaboom'), host);

      expect(response.json).toHaveBeenCalledWith({
        statusCode: 500,
        message: 'Internal server error',
      });
    });

    it('does not write a second response when headers were already sent', () => {
      const { host, response } = createHost({ headersSent: true });

      new AllExceptionsFilter().catch(new Error('mid-stream failure'), host);

      expect(response.status).not.toHaveBeenCalled();
      expect(response.json).not.toHaveBeenCalled();
      expect(Sentry.captureException).toHaveBeenCalledTimes(1);
    });

    it('survives a non-Error throw value', () => {
      const { host, response } = createHost();

      new AllExceptionsFilter().catch('just a string', host);

      expect(response.status).toHaveBeenCalledWith(500);
      expect(Sentry.captureException).toHaveBeenCalledWith('just a string', {
        tags: {},
      });
    });
  });
});
