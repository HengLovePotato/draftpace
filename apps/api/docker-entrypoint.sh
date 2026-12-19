#!/bin/sh
# Apply migrations, optionally (re)seed the demo accounts, then start the API.
set -e
node dist/database/migrate.js
if [ "$SEED_DEMO" = "true" ]; then
  node dist/database/seed.js
fi
exec node dist/main.js
