#!/bin/sh
# Applies the migrations. Run once per deploy (compose's migrate service, the
# chart's hook Job), not on every replica's start.
set -e

# Telemetry isn't needed for this short-lived job.
export NODE_OPTIONS=""

npx prisma migrate deploy
