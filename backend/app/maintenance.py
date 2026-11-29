"""Periodic housekeeping (run daily, e.g. from cron): `python -m app.maintenance`.

- deletes cache rows that expired more than STALE_KEEP ago (recently expired rows are kept as an
  outage fallback);
- deletes revoked-token rows whose tokens have expired anyway.
"""

import asyncio
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete

from app.database.session import SessionLocal, engine
from app.models import CachedResource, RevokedToken

STALE_KEEP = timedelta(days=7)


async def purge(session_factory=SessionLocal, now: datetime | None = None) -> tuple[int, int]:
    now = now or datetime.now(UTC)
    async with session_factory() as session:
        cache = await session.execute(delete(CachedResource).where(CachedResource.expires_at < now - STALE_KEEP))
        tokens = await session.execute(delete(RevokedToken).where(RevokedToken.expires_at < now))
        await session.commit()
    return cache.rowcount, tokens.rowcount


async def _main() -> None:
    cache, tokens = await purge()
    await engine.dispose()
    print(f"Purged {cache} expired cache entries and {tokens} expired token revocations.")


if __name__ == "__main__":
    asyncio.run(_main())
