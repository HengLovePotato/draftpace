// Return PostgreSQL DATE values as plain 'YYYY-MM-DD' strings. By default node-postgres turns
// them into JavaScript Dates at local midnight, which shifts days in non-UTC server zones.
import pg from 'pg';

pg.types.setTypeParser(pg.types.builtins.DATE, (value: string) => value);
