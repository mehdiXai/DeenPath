"""Two-level, always-expiring cache for public UmmahAPI responses.

Level 1: in-process LRU (fast, lost on restart).
Level 2: the `cached_resources` table (shared across workers and restarts).

Every entry has an expiry. Expired entries are kept so they can be served as a *stale*
fallback when UmmahAPI is unreachable; fresh data always wins when the API is up.
The cache must never break a request: database errors are logged and treated as misses.
"""

import hashlib
import logging
from collections import OrderedDict
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.models import CachedResource

logger = logging.getLogger(__name__)

MAX_KEY_LENGTH = 255


@dataclass(frozen=True)
class CacheHit:
    payload: Any
    expires_at: datetime

    def is_fresh(self, now: datetime) -> bool:
        return self.expires_at > now


def _aware(dt: datetime) -> datetime:
    # SQLite returns naive datetimes; everything we store is UTC.
    return dt if dt.tzinfo else dt.replace(tzinfo=UTC)


def normalize_key(key: str) -> str:
    if len(key) <= MAX_KEY_LENGTH:
        return key
    return "sha256:" + hashlib.sha256(key.encode("utf-8")).hexdigest()


class CacheService:
    def __init__(
        self,
        session_factory: async_sessionmaker[AsyncSession] | None,
        max_memory_entries: int = 1000,
        clock=lambda: datetime.now(UTC),
    ):
        self._sessions = session_factory
        self._memory: OrderedDict[tuple[str, str], CacheHit] = OrderedDict()
        self._max = max_memory_entries
        self.now = clock

    # -- public API ----------------------------------------------------------
    async def get(self, kind: str, key: str) -> CacheHit | None:
        """Return the cached entry (fresh *or* stale), or None. Callers check `is_fresh`."""
        mkey = (kind, normalize_key(key))
        hit = self._memory.get(mkey)
        if hit and hit.is_fresh(self.now()):
            self._memory.move_to_end(mkey)
            return hit
        db_hit = await self._db_get(kind, mkey[1])
        if db_hit and db_hit.is_fresh(self.now()):
            self._remember(mkey, db_hit)
        return db_hit or hit

    async def set(
        self, kind: str, key: str, payload: Any, ttl: timedelta | None = None, expires_at: datetime | None = None
    ) -> None:
        if expires_at is None:
            expires_at = self.now() + (ttl or timedelta(hours=1))
        mkey = (kind, normalize_key(key))
        self._remember(mkey, CacheHit(payload, expires_at))
        await self._db_set(kind, mkey[1], payload, expires_at)

    def clear_memory(self) -> None:
        self._memory.clear()

    # -- internals -------------------------------------------------------------
    def _remember(self, mkey: tuple[str, str], hit: CacheHit) -> None:
        self._memory[mkey] = hit
        self._memory.move_to_end(mkey)
        while len(self._memory) > self._max:
            self._memory.popitem(last=False)

    async def _db_get(self, kind: str, key: str) -> CacheHit | None:
        if self._sessions is None:
            return None
        try:
            async with self._sessions() as session:
                row = await session.scalar(
                    select(CachedResource).where(
                        CachedResource.resource_type == kind,
                        CachedResource.external_resource_id == key,
                        CachedResource.language == "any",
                    )
                )
                return CacheHit(row.payload, _aware(row.expires_at)) if row else None
        except SQLAlchemyError:
            logger.warning("Cache read failed for %s:%s", kind, key, exc_info=True)
            return None

    async def _db_set(self, kind: str, key: str, payload: Any, expires_at: datetime) -> None:
        if self._sessions is None:
            return
        try:
            async with self._sessions() as session:
                row = await session.scalar(
                    select(CachedResource).where(
                        CachedResource.resource_type == kind,
                        CachedResource.external_resource_id == key,
                        CachedResource.language == "any",
                    )
                )
                if row is None:
                    row = CachedResource(resource_type=kind, external_resource_id=key, language="any")
                    session.add(row)
                row.payload = payload
                row.fetched_at = self.now()
                row.expires_at = expires_at
                try:
                    await session.commit()
                except IntegrityError:
                    await session.rollback()  # another request cached it concurrently: fine
        except SQLAlchemyError:
            logger.warning("Cache write failed for %s:%s", kind, key, exc_info=True)
