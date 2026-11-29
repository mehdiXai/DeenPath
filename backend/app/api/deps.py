"""Shared service instances, exposed as FastAPI dependencies (overridable in tests)."""

from functools import lru_cache

import httpx

from app.core.config import get_settings
from app.database.session import SessionLocal
from app.services.ai_providers.gemini import GeminiProvider
from app.services.ai_service import SearchInterpreter
from app.services.cache_service import CacheService
from app.services.resource_service import ResourceService
from app.services.search_service import SearchService
from app.services.ummah_service import UmmahClient


@lru_cache
def get_ummah_client() -> UmmahClient:
    s = get_settings()
    http = UmmahClient.build_http_client(s.ummah_api_base_url, s.ummah_api_key.get_secret_value(), s.ummah_api_timeout_seconds)
    cache = CacheService(SessionLocal, max_memory_entries=s.cache_memory_max_entries)
    return UmmahClient(http, cache, max_retries=s.ummah_api_max_retries, backoff_seconds=s.ummah_api_retry_backoff_seconds)


def get_resource_service() -> ResourceService:
    return _resource_service()


@lru_cache
def _resource_service() -> ResourceService:
    return ResourceService(get_ummah_client())


@lru_cache
def _gemini_http() -> httpx.AsyncClient:
    return httpx.AsyncClient(timeout=httpx.Timeout(get_settings().gemini_timeout_seconds, connect=5.0))


@lru_cache
def get_interpreter() -> SearchInterpreter:
    s = get_settings()
    primary = None
    if s.ai_enabled:  # the app works without a key: keyword fallback only
        primary = GeminiProvider(
            _gemini_http(),
            api_key=s.gemini_api_key.get_secret_value(),
            model=s.gemini_model,
            base_url=s.gemini_base_url,
        )
    return SearchInterpreter(primary)


def get_search_service() -> SearchService:
    return SearchService(get_interpreter(), _resource_service())


async def close_clients() -> None:
    if get_ummah_client.cache_info().currsize:
        await get_ummah_client().http.aclose()
    if _gemini_http.cache_info().currsize:
        await _gemini_http().aclose()
