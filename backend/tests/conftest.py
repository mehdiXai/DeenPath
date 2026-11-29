"""Test fixtures: an isolated in-memory SQLite database and an ASGI test client.

External services (UmmahAPI, Gemini) are never called from unit tests; they are mocked with respx.
"""

import os

os.environ["ENVIRONMENT"] = "test"
os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///:memory:"
os.environ["JWT_SECRET_KEY"] = "test-secret-key-not-for-production-use-0123456789"
os.environ["GEMINI_API_KEY"] = ""
os.environ["UMMAH_API_KEY"] = ""

import pytest
import respx
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.api.deps import get_resource_service, get_search_service
from app.core.rate_limit import limiter
from app.database.session import get_db
from app.main import create_app
from app.models import Base
from app.services.ai_service import SearchInterpreter
from app.services.cache_service import CacheService
from app.services.resource_service import ResourceService
from app.services.search_service import SearchService
from app.services.ummah_service import UmmahClient


@pytest.fixture
async def session_factory():
    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield async_sessionmaker(engine, expire_on_commit=False)
    await engine.dispose()


@pytest.fixture
async def db_session(session_factory):
    async with session_factory() as session:
        yield session


UMMAH_TEST_URL = "https://ummah.test"


@pytest.fixture
async def ummah(session_factory):
    """UmmahClient pointed at a fake host (mocked with respx), real cache on the test DB."""
    http = UmmahClient.build_http_client(UMMAH_TEST_URL, "test-key", timeout=2)
    client = UmmahClient(http, CacheService(session_factory), max_retries=2, backoff_seconds=0)
    yield client
    await http.aclose()


@pytest.fixture
async def ummah_mock():
    with respx.mock(base_url=UMMAH_TEST_URL, assert_all_called=False) as mock:
        yield mock


@pytest.fixture
def interpreter_primary():
    """The AI provider used by the search endpoint in tests (None = keyword fallback only)."""
    return None


@pytest.fixture
async def client(db_session, ummah, interpreter_primary):
    limiter.reset()
    app = create_app()

    async def _override_db():
        yield db_session

    app.dependency_overrides[get_db] = _override_db
    resources = ResourceService(ummah)
    app.dependency_overrides[get_resource_service] = lambda: resources
    app.dependency_overrides[get_search_service] = lambda: SearchService(SearchInterpreter(interpreter_primary), resources)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        yield ac
