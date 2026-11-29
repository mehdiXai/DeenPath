async def test_health_reports_ok(client):
    res = await client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["database"] == "ok"
    assert body["ai_configured"] is False  # key is blank in tests


async def test_unknown_route_returns_json_error(client):
    res = await client.get("/api/does-not-exist")
    assert res.status_code == 404
    assert res.json()["error"]["code"] == "http_error"


async def test_oversized_request_is_rejected(client):
    res = await client.post("/api/health", content=b"x" * (65 * 1024))
    assert res.status_code == 413
