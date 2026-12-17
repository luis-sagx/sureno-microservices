#!/bin/sh
set -eu

mongosh --quiet \
  --host mongo:27017 \
  --username "$MONGO_ROOT_USERNAME" \
  --password "$MONGO_ROOT_PASSWORD" \
  --authenticationDatabase admin \
  --file /scripts/init/10-create-databases.js
