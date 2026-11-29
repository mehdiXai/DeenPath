#!/bin/sh
# Container entrypoint: apply database migrations, load/update categories, start the server.
set -e
python -m alembic upgrade head
python -m app.database.seed
# --proxy-headers: hosting platforms (Render, Railway...) put a proxy in front of the app; this makes
# rate limiting see the real client address. If you expose the container directly to the internet,
# set FORWARDED_ALLOW_IPS to your proxy's address instead of "*".
exec python -m uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" \
  --proxy-headers --forwarded-allow-ips="${FORWARDED_ALLOW_IPS:-*}"
