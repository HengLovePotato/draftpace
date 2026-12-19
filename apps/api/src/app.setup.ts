import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { QueryFailedFilter } from './common/query-failed.filter.js';
import type { AppConfig } from './config/config.js';
import { SESSION_COOKIE } from './auth/tokens.js';

export function buildOpenApi(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Draftpace API')
    .setDescription(
      'REST API for Draftpace: writing projects with word targets and deadlines, writing ' +
        'sessions, milestones, days off, an adaptive daily pace, streaks and yearly stats. ' +
        `Authentication is a session cookie (\`${SESSION_COOKIE}\`) set by /api/auth/login or /api/auth/register.`,
    )
    .setVersion('0.1.0')
    .setLicense('MIT', 'https://opensource.org/licenses/MIT')
    .addCookieAuth(SESSION_COOKIE)
    .addServer('http://localhost:3000', 'Local API')
    .build();
  return SwaggerModule.createDocument(app, config);
}

/** Shared HTTP setup for main.ts, the integration tests and the OpenAPI export. */
export function configureApp(app: INestApplication, config: AppConfig): INestApplication {
  app.setGlobalPrefix('api');
  app.use(helmet());
  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      stopAtFirstError: true,
    }),
  );
  app.useGlobalFilters(new QueryFailedFilter());
  if (config.corsOrigins.length > 0) {
    app.enableCors({ origin: config.corsOrigins, credentials: true });
  }
  app.enableShutdownHooks();
  return app;
}
