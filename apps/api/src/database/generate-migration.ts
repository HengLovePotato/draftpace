/**
 * Generates a migration from the difference between the entities and the database:
 *   npm run db:migration:generate -- AddSomething
 * With --check it only reports drift and exits 1 when the entities and migrations disagree
 * (used in CI after `db:migrate`).
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import dataSource from './data-source.js';

const args = process.argv.slice(2);
const check = args.includes('--check');
const name = args.find((a) => !a.startsWith('--'));
if (!check && !name) {
  console.error('Usage: db:migration:generate <PascalCaseName>  |  db:migration:check');
  process.exit(2);
}

await dataSource.initialize();
const sql = await dataSource.driver.createSchemaBuilder().log();
await dataSource.destroy();

if (check) {
  if (sql.upQueries.length > 0) {
    console.error('Entities and migrations are out of sync. Pending changes:');
    for (const q of sql.upQueries) console.error(`  ${q.query}`);
    process.exit(1);
  }
  console.info('Entities and migrations are in sync.');
  process.exit(0);
}

if (sql.upQueries.length === 0) {
  console.info('No changes: entities match the database.');
  process.exit(0);
}

const timestamp = Date.now();
const className = `${name}${timestamp}`;
const esc = (q: string) => q.replace(/\\/g, '\\\\').replace(/`/g, '\\`');
const up = sql.upQueries.map((q) => `    await queryRunner.query(\`${esc(q.query)}\`);`).join('\n');
const down = [...sql.downQueries]
  .reverse()
  .map((q) => `    await queryRunner.query(\`${esc(q.query)}\`);`)
  .join('\n');
const file = path.join(import.meta.dirname, 'migrations', `${timestamp}-${name}.ts`);
writeFileSync(
  file,
  `import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ${className} implements MigrationInterface {
  name = '${className}';

  public async up(queryRunner: QueryRunner): Promise<void> {
${up}
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
${down}
  }
}
`,
);
console.info(
  `Wrote ${path.relative(process.cwd(), file)} — register ${className} in migrations/index.ts.`,
);
