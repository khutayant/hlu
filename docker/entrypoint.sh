#!/bin/sh
set -eu

echo "==> Running database migrations"
node ./node_modules/typeorm/cli.js migration:run -d dist/src/database/database.config.js

echo "==> Starting hlu-server"
exec node dist/src/main.js
