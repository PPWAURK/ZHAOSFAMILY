import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';
import { parseBearerToken } from '../../auth/auth-token.utils';
import type { AuthenticatedRequest } from '../../auth/authenticated-request';

/** Machine access for the n8n review pipeline (REVIEWS_PIPELINE_TOKEN). */
@Injectable()
export class ReviewsPipelineTokenGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const configuredToken = this.configService
      .get<string>('REVIEWS_PIPELINE_TOKEN')
      ?.trim();
    const presentedToken = parseBearerToken(request.headers.authorization);

    if (!configuredToken || !presentedToken) {
      throw new UnauthorizedException('REVIEWS_PIPELINE_TOKEN_INVALID');
    }

    const configuredBuffer = Buffer.from(configuredToken);
    const presentedBuffer = Buffer.from(presentedToken);

    if (
      configuredBuffer.length !== presentedBuffer.length ||
      !timingSafeEqual(configuredBuffer, presentedBuffer)
    ) {
      throw new UnauthorizedException('REVIEWS_PIPELINE_TOKEN_INVALID');
    }

    return true;
  }
}
