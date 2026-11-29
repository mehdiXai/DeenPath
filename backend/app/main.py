from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from slowapi.errors import RateLimitExceeded

from app.api.deps import close_clients
from app.api.routes import auth, categories, health, personal, resources, search
from app.core.config import get_settings
from app.core.errors import register_error_handlers
from app.core.logging import configure_logging
from app.core.middleware import BodySizeLimitMiddleware, SecurityHeadersMiddleware
from app.core.rate_limit import limiter, rate_limit_handler
from app.core.spa import mount_spa

MAX_REQUEST_BYTES = 64 * 1024  # request size limit: DeenPath only receives small JSON bodies

configure_logging()


@asynccontextmanager
async def lifespan(_: FastAPI):
    yield
    await close_clients()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        lifespan=lifespan,
        title=settings.app_name,
        version=settings.app_version,
        docs_url="/api/docs" if settings.environment != "production" else None,
        openapi_url="/api/openapi.json" if settings.environment != "production" else None,
    )

    # Middleware runs outermost-last: size limit -> security headers -> gzip -> CORS -> app.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,  # auth uses a Bearer header, not cookies
        allow_methods=["GET", "POST", "PATCH", "DELETE"],
        allow_headers=["Authorization", "Content-Type", "Accept-Language"],
        max_age=600,
    )
    app.add_middleware(GZipMiddleware, minimum_size=1000)
    app.add_middleware(
        SecurityHeadersMiddleware,
        hsts=settings.environment == "production",
        csp_exempt_paths=("/api/docs",),
    )
    app.add_middleware(BodySizeLimitMiddleware, max_bytes=MAX_REQUEST_BYTES)

    register_error_handlers(app)
    app.state.limiter = limiter
    app.add_exception_handler(RateLimitExceeded, rate_limit_handler)
    app.include_router(health.router, prefix="/api")
    app.include_router(categories.router, prefix="/api")
    app.include_router(resources.router, prefix="/api")
    app.include_router(search.router, prefix="/api")
    app.include_router(auth.router, prefix="/api")
    for router in (personal.favorites, personal.history, personal.collections):
        app.include_router(router, prefix="/api")
    if settings.frontend_dist_dir:
        mount_spa(app, Path(settings.frontend_dist_dir))  # after the API routes, so /api/* always wins
    return app


app = create_app()
