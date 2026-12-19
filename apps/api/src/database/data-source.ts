/**
 * The TypeORM DataSource used by the migration and seed scripts. The NestJS app builds its
 * own connection from the same options (see app.module.ts).
 */
import '../config/load-env.js';
import './pg-types.js';
import { DataSource, type DataSourceOptions } from 'typeorm';
import { ENTITIES } from './entities.js';
import { MIGRATIONS } from './migrations/index.js';

export function dataSourceOptions(url: string): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    // gen_random_uuid() is built into PostgreSQL 13+, so no uuid-ossp extension is needed.
    uuidExtension: 'pgcrypto',
    entities: ENTITIES,
    migrations: MIGRATIONS,
    migrationsTableName: 'typeorm_migrations',
    synchronize: false,
    logging: ['error'],
  };
}

export default new DataSource(dataSourceOptions(process.env.DATABASE_URL ?? ''));
