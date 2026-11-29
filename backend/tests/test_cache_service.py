from datetime import UTC, datetime, timedelta

from sqlalchemy import select

from app.models import CachedResource
from app.services.cache_service import CacheService, normalize_key


async def test_memory_lru_evicts_oldest(session_factory):
    cache = CacheService(None, max_memory_entries=2)
    for k in ("a", "b", "c"):
        await cache.set("meta", k, {"k": k}, ttl=timedelta(minutes=5))
    assert await cache.get("meta", "a") is None
    assert (await cache.get("meta", "c")).payload == {"k": "c"}


async def test_entries_always_expire_and_are_persisted(session_factory):
    cache = CacheService(session_factory)
    await cache.set("quran", "/api/x", {"v": 1}, ttl=timedelta(hours=1))
    async with session_factory() as s:
        row = await s.scalar(select(CachedResource))
    assert row.payload == {"v": 1} and row.expires_at is not None
    cache.now = lambda: datetime.now(UTC) + timedelta(hours=2)
    cache.clear_memory()
    hit = await cache.get("quran", "/api/x")
    assert hit is not None and not hit.is_fresh(cache.now())  # stale, kept only as an outage fallback


async def test_long_keys_are_hashed():
    key = "/api/quran/search?q=" + "x" * 400
    assert len(normalize_key(key)) <= 255 and normalize_key(key) == normalize_key(key)


async def test_database_errors_never_break_requests():

    class Boom:
        def __call__(self):
            from sqlalchemy.exc import OperationalError

            raise OperationalError("SELECT", {}, Exception("db down"))

    cache = CacheService(Boom())
    await cache.set("meta", "k", {"ok": True})  # write failure swallowed
    assert (await cache.get("meta", "k")).payload == {"ok": True}  # memory layer still works
