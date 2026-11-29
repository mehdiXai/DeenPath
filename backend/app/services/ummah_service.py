"""The only module that talks to UmmahAPI.

Responsibilities:
- one shared async HTTP client (timeouts, optional X-API-Key header);
- retries with exponential backoff for *temporary* failures only (timeouts, 429, 5xx);
- validation of the response envelope `{success, data}` (see docs/api-integration.md);
- caching through CacheService, with stale data served if UmmahAPI is down.

Only endpoints verified against the live API are used. Return values are the raw `data`
objects; turning them into DeenPath resources is the job of `normalizers.py`.
"""

import asyncio
import logging
from datetime import datetime, timedelta
from typing import Any
from urllib.parse import urlencode

import httpx
from pydantic import BaseModel, ValidationError

from app.core.errors import ExternalServiceError, NotFoundError
from app.services.cache_service import CacheService

logger = logging.getLogger(__name__)

RETRY_STATUSES = {429, 500, 502, 503, 504}
MAX_RETRY_AFTER_SECONDS = 3.0

# Cache lifetimes. Religious texts do not change, but the provider may fix errors, so
# nothing is cached forever.
TTL_META = timedelta(days=7)  # surah list, collections, tafsir list, dua categories
TTL_TEXT = timedelta(days=30)  # single ayah / hadith / tafsir
TTL_DUA = timedelta(days=7)
TTL_SEARCH = timedelta(hours=12)


class UpstreamNotFound(NotFoundError):
    """UmmahAPI answered 400/404: the requested reference does not exist."""


class _Envelope(BaseModel):
    success: bool
    data: dict[str, Any] | list[Any] | None = None


class UmmahClient:
    def __init__(
        self,
        http: httpx.AsyncClient,
        cache: CacheService,
        *,
        max_retries: int = 2,
        backoff_seconds: float = 0.4,
    ):
        self.http = http
        self.cache = cache
        self.max_retries = max_retries
        self.backoff = backoff_seconds

    @classmethod
    def build_http_client(cls, base_url: str, api_key: str, timeout: float) -> httpx.AsyncClient:
        headers = {"Accept": "application/json", "User-Agent": "DeenPath/0.1 (educational project)"}
        if api_key:
            headers["X-API-Key"] = api_key  # verified header; keeps the key out of URLs and logs
        return httpx.AsyncClient(
            base_url=base_url.rstrip("/"),
            headers=headers,
            timeout=httpx.Timeout(timeout, connect=5.0),
            follow_redirects=True,
        )

    # -- core ----------------------------------------------------------------
    async def get(
        self,
        path: str,
        params: dict[str, Any] | None = None,
        *,
        kind: str,
        ttl: timedelta | None = None,
        cache_key: str | None = None,
        expires_at: datetime | None = None,
    ) -> Any:
        """GET `path`, returning the envelope's `data`. Cached under (kind, cache_key or URL)."""
        key = cache_key or (path + ("?" + urlencode(sorted(params.items())) if params else ""))
        hit = await self.cache.get(kind, key)
        if hit and hit.is_fresh(self.cache.now()):
            return hit.payload
        try:
            data = await self._fetch(path, params)
        except UpstreamNotFound:
            raise
        except ExternalServiceError:
            if hit is not None:
                logger.warning("UmmahAPI unavailable; serving stale cache for %s", key)
                return hit.payload
            raise
        await self.cache.set(kind, key, data, ttl=ttl, expires_at=expires_at)
        return data

    async def _fetch(self, path: str, params: dict[str, Any] | None) -> Any:
        attempts = self.max_retries + 1
        for attempt in range(attempts):
            last = attempt == attempts - 1
            try:
                response = await self.http.get(path, params=params)
            except (httpx.TimeoutException, httpx.TransportError) as exc:
                logger.warning("UmmahAPI %s failed (%s), attempt %d/%d", path, type(exc).__name__, attempt + 1, attempts)
                if last:
                    raise ExternalServiceError("The Islamic content provider is not reachable right now.") from exc
                await asyncio.sleep(self.backoff * 2**attempt)
                continue

            if response.status_code in RETRY_STATUSES:
                logger.warning("UmmahAPI %s returned %d, attempt %d/%d", path, response.status_code, attempt + 1, attempts)
                if last:
                    raise ExternalServiceError("The Islamic content provider is temporarily unavailable.")
                await asyncio.sleep(self._retry_delay(response, attempt))
                continue

            if response.status_code in (400, 404):
                raise UpstreamNotFound("The requested resource was not found.")
            if response.status_code >= 400:
                raise ExternalServiceError("The Islamic content provider returned an error.")
            return self._unwrap(response, path)
        raise ExternalServiceError("The Islamic content provider is temporarily unavailable.")  # pragma: no cover

    def _retry_delay(self, response: httpx.Response, attempt: int) -> float:
        retry_after = response.headers.get("retry-after", "")
        if retry_after.isdigit():
            return min(float(retry_after), MAX_RETRY_AFTER_SECONDS)
        return self.backoff * 2**attempt

    @staticmethod
    def _unwrap(response: httpx.Response, path: str) -> Any:
        try:
            envelope = _Envelope.model_validate(response.json())
        except (ValueError, ValidationError) as exc:
            logger.error("UmmahAPI %s returned an unexpected body", path)
            raise ExternalServiceError("The Islamic content provider returned an unexpected response.") from exc
        if not envelope.success or envelope.data is None:
            raise ExternalServiceError("The Islamic content provider returned an unexpected response.")
        return envelope.data

    # -- verified endpoints ------------------------------------------------------
    async def surahs(self) -> list[dict]:
        data = await self.get("/api/quran/surahs", kind="meta", ttl=TTL_META)
        return _list(data, "surahs")

    async def ayah(self, surah: int, ayah: int) -> dict:
        return await self.get(f"/api/quran/surah/{surah}/ayah/{ayah}", kind="quran", ttl=TTL_TEXT)

    async def search_quran(self, q: str, limit: int = 10) -> list[dict]:
        data = await self.get("/api/quran/search", {"q": q, "limit": limit}, kind="search", ttl=TTL_SEARCH)
        return _list(data, "results")

    async def dua(self, dua_id: int) -> dict:
        return await self.get(f"/api/duas/{dua_id}", kind="dua", ttl=TTL_DUA)

    async def dua_categories(self) -> list[dict]:
        return _list(await self.get("/api/duas/categories", kind="meta", ttl=TTL_META), "categories")

    async def duas_by_category(self, category: str) -> list[dict]:
        data = await self.get(f"/api/duas/category/{category}", kind="dua", ttl=TTL_DUA)
        return _list(data, "duas")

    async def search_duas(self, q: str) -> list[dict]:
        return _list(await self.get("/api/duas/search", {"q": q}, kind="search", ttl=TTL_SEARCH), "results")

    async def hadith_collections(self) -> list[dict]:
        data = await self.get("/api/hadith/collections", kind="meta", ttl=TTL_META)
        return _list(data, "collections")

    async def hadith(self, collection: str, number: int) -> dict:
        return await self.get(f"/api/hadith/{collection}/{number}", kind="hadith", ttl=TTL_TEXT)

    async def search_hadith(self, q: str, limit: int = 10, collection: str | None = None) -> list[dict]:
        params: dict[str, Any] = {"q": q, "limit": limit}
        if collection:
            params["collection"] = collection
        return _list(await self.get("/api/hadith/search", params, kind="search", ttl=TTL_SEARCH), "hadiths")

    async def tafsirs(self) -> list[dict]:
        return _list(await self.get("/api/tafsir", kind="meta", ttl=TTL_META), "tafasir")

    async def tafsir(self, key: str, surah: int, ayah: int) -> dict:
        data = await self.get(f"/api/tafsir/{key}/surah/{surah}/ayah/{ayah}", kind="tafsir", ttl=TTL_TEXT)
        if not isinstance(data, dict) or not isinstance(data.get("tafsir"), dict):
            raise ExternalServiceError("The Islamic content provider returned an unexpected response.")
        return data

    async def random(self, kind: str, *, day: str, expires_at: datetime) -> dict:
        """`/api/{quran|duas|hadith}/random`, cached once per UTC day so everyone sees the same item."""
        path = {"quran": "/api/quran/random", "dua": "/api/duas/random", "hadith": "/api/hadith/random"}[kind]
        return await self.get(path, kind="daily", cache_key=f"{day}:{kind}", expires_at=expires_at)


def _list(data: Any, key: str) -> list[dict]:
    """Extract a list field from a `data` object, rejecting unexpected shapes."""
    items = data.get(key) if isinstance(data, dict) else None
    if not isinstance(items, list):
        raise ExternalServiceError("The Islamic content provider returned an unexpected response.")
    return [item for item in items if isinstance(item, dict)]
