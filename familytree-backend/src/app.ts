import { BadRequestException, INestApplication, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import hpp from 'hpp';
import { AppModule } from './app.module';
import config from './config/config';
import { AllExceptionsFilter } from './shared/filters/allExceptions.filter';
import messages from './shared/utils/messages';

/**
 * Builds the Nest application with all global settings.
 * Used by main.ts and by the API tests so both run the same setup.
 */
export async function createApp(): Promise<INestApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: config.env === 'test' ? false : undefined });
  app.use(helmet());
  app.use(hpp());
  app.enableCors({
    origin: config.corsOrigins,
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Tree-Id', 'X-User-Consent'],
  });
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.useBodyParser('json', { limit: '2mb' });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) => {
        // Nested DTOs (dates, relativeOf) report on the deepest child.
        let first = errors[0];
        while (first && !first.constraints && first.children?.length) first = first.children[0];
        const c = first?.constraints;
        const text = c ? (c.isNotEmpty ?? Object.values(c)[0]) : messages.common.validation_failed;
        return new BadRequestException({ error: 'Bad Request', message: text });
      },
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();
  return app;
}
