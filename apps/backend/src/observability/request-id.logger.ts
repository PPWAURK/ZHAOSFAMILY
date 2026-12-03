import { ConsoleLogger } from '@nestjs/common';
import { getRequestId } from './request-context';

/**
 * Nest's default console logger, plus a `[req:<id>]` tag on every line emitted
 * while an HTTP request is being handled, so one request's logs can be grepped
 * together and matched with the X-Request-Id the client / Sentry saw.
 */
export class RequestIdLogger extends ConsoleLogger {
  protected override formatContext(context: string): string {
    const base = super.formatContext(context);
    const requestId = getRequestId();

    return requestId ? `${base}[req:${requestId}] ` : base;
  }
}
