import './database/pg-types.js';
import { Module, type DynamicModule } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module.js';
import { APP_CONFIG, type AppConfig } from './config/config.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import { dataSourceOptions } from './database/data-source.js';
import { DaysOffModule } from './days-off/days-off.module.js';
import { HealthController } from './health/health.controller.js';
import { MilestonesModule } from './milestones/milestones.module.js';
import { ProjectsModule } from './projects/projects.module.js';
import { SessionsModule } from './sessions/sessions.module.js';

@Module({})
export class AppModule {
  /** Builds the root module from an explicit config so tests can pass their own. */
  static register(config: AppConfig): DynamicModule {
    return {
      module: AppModule,
      global: true,
      imports: [
        TypeOrmModule.forRoot({ ...dataSourceOptions(config.databaseUrl), migrationsRun: false }),
        ThrottlerModule.forRoot([{ name: 'auth', ttl: 60_000, limit: config.authRateLimit }]),
        AuthModule,
        ProjectsModule,
        MilestonesModule,
        SessionsModule,
        DaysOffModule,
        DashboardModule,
      ],
      controllers: [HealthController],
      providers: [{ provide: APP_CONFIG, useValue: config }],
      exports: [APP_CONFIG],
    };
  }
}
