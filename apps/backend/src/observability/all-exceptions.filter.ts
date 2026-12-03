import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import type { Request, Response } from 'express';
import { REQUEST_ID_HEADER } from './request-id.middleware';

const GENERIC_SERVER_ERROR_MESSAGE = 'Internal server error';
// Typed as a plain number: comparing a numeric status with the HttpStatus enum
// directly trips @typescript-eslint/no-unsafe-enum-comparison.
const INTERNAL_SERVER_ERROR: number = HttpStatus.INTERNAL_SERVER_ERROR;

/**
 * Last-resort handler.
 *  - 4xx HttpExceptions: answered exactly as Nest's default filter would, so
 *    existing clients see no change (validation messages, 401/403/429 shapes).
 *  - 5xx / unknown errors: logged with request id + stack, reported to Sentry,
 *    and answered with a generic body (no internals) carrying the request id.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const request = http.getRequest<Request>();
    const requestId = readRequestId(response);
    const status = resolveStatus(exception);
    const isServerError = status >= INTERNAL_SERVER_ERROR;

    if (isServerError) {
      this.reportServerError(exception, request, status, requestId);
    }
    if (response.headersSent) {
      return;
    }

    response
      .status(status)
      .json(
        buildBody(exception, status, isServerError ? requestId : undefined),
      );
  }

  private reportServerError(
    exception: unknown,
    request: Request,
    status: number,
    requestId: string | undefined,
  ): void {
    const path = request.url.split('?')[0];
    const stack = exception instanceof Error ? exception.stack : undefined;
    const reason =
      exception instanceof Error ? exception.message : String(exception);

    this.logger.error(
      `${request.method} ${path} -> ${status} [req ${requestId ?? 'n/a'}]: ${reason}`,
      stack,
    );
    Sentry.captureException(exception, {
      tags: requestId ? { request_id: requestId } : {},
    });
  }
}

function resolveStatus(exception: unknown): number {
  return exception instanceof HttpException
    ? exception.getStatus()
    : HttpStatus.INTERNAL_SERVER_ERROR;
}

function readRequestId(response: Response): string | undefined {
  const value = response.getHeader(REQUEST_ID_HEADER);

  return typeof value === 'string' ? value : undefined;
}

function buildBody(
  exception: unknown,
  status: number,
  requestId: string | undefined,
): object {
  const withRequestId = (body: object): object =>
    requestId ? { ...body, requestId } : body;

  if (!(exception instanceof HttpException)) {
    return withRequestId({
      statusCode: status,
      message: GENERIC_SERVER_ERROR_MESSAGE,
    });
  }

  // A plain 500 may carry internals in its message; any other deliberately
  // thrown status (4xx, 502, 503…) keeps the body its author wrote.
  if (status === INTERNAL_SERVER_ERROR) {
    return withRequestId({
      statusCode: status,
      message: GENERIC_SERVER_ERROR_MESSAGE,
    });
  }

  const body = exception.getResponse();

  return withRequestId(
    typeof body === 'string' ? { statusCode: status, message: body } : body,
  );
}
