from datetime import UTC, datetime, timedelta

from httpx import ASGITransport, AsyncClient

from app.main import create_app
from app.maintenance import purge
from app.models import CachedResource, RevokedToken


async def test_security_headers_on_every_response(client):
    for path in ("/api/health", "/api/does-not-exist"):
        res = await client.get(path)
        csp = res.headers["content-security-policy"]
        assert "default-src 'self'" in csp and "frame-ancestors 'none'" in csp and "script-src 'self'" in csp
        assert "unsafe-inline" not in csp and "unsafe-eval" not in csp
        assert res.headers["x-content-type-options"] == "nosniff"
        assert res.headers["x-frame-options"] == "DENY"
        assert res.headers["referrer-policy"] == "strict-origin-when-cross-origin"
        assert "strict-transport-security" not in res.headers  # only in production (HTTPS)


async def test_chunked_body_without_content_length_is_limited(client):
    async def chunks():
        for _ in range(100):
            yield b"x" * 1024  # 100 KB streamed, no Content-Length header

    res = await client.post("/api/search", content=chunks(), headers={"Content-Type": "application/json"})
    assert res.status_code == 413 and res.json()["error"]["code"] == "payload_too_large"


async def test_cors_allows_only_the_configured_frontend(client):
    allowed = await client.options(
        "/api/health", headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "GET"}
    )
    blocked = await client.options(
        "/api/health", headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"}
    )
    assert allowed.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert "access-control-allow-origin" not in blocked.headers
    assert allowed.headers.get("access-control-allow-credentials") is None


async def test_large_json_responses_are_gzipped(client, db_session):
    from app.database.seed import seed_categories

    await seed_categories(db_session)
    res = await client.get("/api/categories", headers={"Accept-Encoding": "gzip"})
    assert res.headers.get("content-encoding") == "gzip"


async def test_spa_is_served_with_api_precedence_and_no_path_traversal(tmp_path, monkeypatch, db_session):
    from app.core.config import get_settings

    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<!doctype html><title>DeenPath</title>")
    (dist / "assets" / "app-abc123.js").write_text("console.log(1)")
    (dist / "favicon.svg").write_text("<svg/>")
    (tmp_path / "secret.txt").write_text("top secret")
    monkeypatch.setattr(get_settings(), "frontend_dist_dir", str(dist))
    app = create_app()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        page = await c.get("/search?q=travel")  # client-side route -> index.html
        assert page.status_code == 200 and "DeenPath" in page.text and page.headers["cache-control"] == "no-cache"
        asset = await c.get("/assets/app-abc123.js")
        assert "immutable" in asset.headers["cache-control"]
        assert (await c.get("/favicon.svg")).text == "<svg/>"
        assert (await c.get("/api/nope")).json()["error"]["code"] == "http_error"  # API 404, not index.html
        traversal = await c.get("/..%2Fsecret.txt")
        assert "top secret" not in traversal.text


async def test_maintenance_purges_only_old_rows(session_factory):
    now = datetime.now(UTC)
    async with session_factory() as s:
        s.add_all(
            [
                CachedResource(resource_type="meta", external_resource_id="old", payload={}, expires_at=now - timedelta(days=30)),
                CachedResource(
                    resource_type="meta", external_resource_id="recent", payload={}, expires_at=now - timedelta(days=1)
                ),
                RevokedToken(jti="expired", expires_at=now - timedelta(minutes=1)),
                RevokedToken(jti="active", expires_at=now + timedelta(hours=1)),
            ]
        )
        await s.commit()
    assert await purge(session_factory, now) == (1, 1)


def test_access_log_drops_queries_and_ip_addresses():
    import logging

    from app.core.logging import PrivacyAccessLogFilter

    record = logging.LogRecord(
        "uvicorn.access",
        logging.INFO,
        "",
        0,
        '%s - "%s %s HTTP/%s" %d',
        ("203.0.113.7:51234", "GET", "/search?q=%D8%A7%D9%84%D8%B5%D8%A8%D8%B1", "1.1", 200),
        None,
    )
    PrivacyAccessLogFilter().filter(record)
    line = record.getMessage()
    assert "203.0.113.7" not in line and "q=" not in line and "/search" in line


def test_empty_frontend_dist_dir_means_unset(monkeypatch):
    from app.core.config import Settings

    monkeypatch.setenv("FRONTEND_DIST_DIR", "")
    assert Settings(_env_file=None).frontend_dist_dir is None
