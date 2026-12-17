import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { isHolding } from '../../auth/access-scope';
import type { AuthenticatedRequest } from '../../auth/authenticated-request';

@Injectable()
export class HoldingAnalyticsGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!isHolding(request.user?.jobRole)) {
      throw new ForbiddenException('PLATFORM_REPORT_FORBIDDEN');
    }

    return true;
  }
}
