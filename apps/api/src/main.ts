import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

async function bootstrap() {
  // rawBody is kept so payment webhooks can verify signatures against the exact bytes received.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });

  const config = app.get(ConfigService);
  // Behind Render's load balancer (and the web app's proxy), the client IP is in X-Forwarded-For.
  const hops = config.get<number>('TRUST_PROXY_HOPS') ?? 0;
  if (hops > 0) app.set('trust proxy', hops);
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({
    // Read via ConfigService: env validation drops unknown keys, so process.env may not have it.
    origin: config.getOrThrow<string[]>('CORS_ORIGINS'),
    credentials: true,
  });
  app.setGlobalPrefix('api/v1');
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableShutdownHooks();

  await app.listen(config.getOrThrow<number>('PORT'));
}
bootstrap();
