"""Per-IP rate limiting (slowapi) for the search endpoint, which triggers AI and external calls.

Uses in-process memory storage: fine for a single instance. Behind a reverse proxy, configure
the proxy to pass the client address (uvicorn --proxy-headers) so limits apply per real client.
"""

from fastapi import Request
from fastapi.responses import JSONResponse
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address, headers_enabled=False)


async def rate_limit_handler(_: Request, exc: RateLimitExceeded) -> JSONResponse:
    return JSONResponse(
        status_code=429,
        content={"error": {"code": "rate_limited", "message": "Too many searches. Please wait a moment and try again."}},
        headers={"Retry-After": "60"},
    )
