// Keep first: Sentry must be initialised before the rest of the app is loaded.
import './instrument';
import { json, urlencoded } from 'express';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './observability/all-exceptions.filter';
import { RequestIdLogger } from './observability/request-id.logger';
import { requestIdMiddleware } from './observability/request-id.middleware';

function parseCorsOrigins(corsOrigin: string | undefined): string[] {
  if (!corsOrigin) {
    return ['http://localhost:3000', 'https://zhaoplatforme.com'];
  }

  return corsOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: new RequestIdLogger(),
  });
  // Derriere un reverse proxy (nginx) qui termine le TLS : sans cela req.protocol
  // vaut "http" et les URL generees (PDF de commande) partent en http://, ce qui
  // fait echouer le telechargement cote mobile (ATS iOS) et degrade le partage.
  app.set('trust proxy', 1);
  const configService = app.get(ConfigService);
  const apiPrefix = configService.get<string>('API_PREFIX') || 'api';
  const port = Number(configService.get<string>('PORT') || 3002);

  const corsOrigins = parseCorsOrigins(
    configService.get<string>('CORS_ORIGINS') ||
      configService.get<string>('CORS_ORIGIN'),
  );

  // First middleware: every later log line / error gets the request id.
  app.use(requestIdMiddleware);
  app.use(
    helmet({
      crossOriginResourcePolicy: false,
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'blob:', ...corsOrigins],
          frameAncestors: corsOrigins,
        },
      },
    }),
  );

  app.use(json({ limit: '6mb' }));
  app.use(urlencoded({ extended: true, limit: '6mb' }));
  app.setGlobalPrefix(apiPrefix);
  app.enableCors({
    credentials: true,
    exposedHeaders: ['Content-Disposition', 'X-Request-Id'],
    origin: corsOrigins,
  });
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  await app.listen(port, '0.0.0.0');
}

void bootstrap();
