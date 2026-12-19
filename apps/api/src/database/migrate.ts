/** Applies pending migrations: `npm run db:migrate` (or `node dist/database/migrate.js`). */
import dataSource from './data-source.js';

await dataSource.initialize();
const applied = await dataSource.runMigrations({ transaction: 'each' });
console.info(
  applied.length
    ? `Applied ${applied.length} migration(s): ${applied.map((m) => m.name).join(', ')}`
    : 'Database is up to date.',
);
await dataSource.destroy();
