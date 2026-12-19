// Migrations are registered explicitly (no glob) so they work the same from TypeScript
// sources, the compiled dist/ folder and the test runner. Append new ones in order.
import { Init1797683870324 } from './1797683870324-Init.js';

export const MIGRATIONS = [Init1797683870324];
