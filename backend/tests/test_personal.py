import httpx

from tests.auth_helpers import bearer, register
from tests.payloads import COLLECTIONS, SURAHS, ayah, dua, error, hadith, ok


def mock_resources(m):
    m.get("/api/quran/surahs").respond(json=SURAHS)
    m.get("/api/hadith/collections").respond(json=COLLECTIONS)
    m.get("/api/quran/surah/2/ayah/255").respond(json=ayah(2, 255))
    m.get("/api/duas/19").respond(json=ok("dua", dua(19)))
    m.get("/api/hadith/nawawi/1").respond(json=ok("hadith", hadith("nawawi", 1, "Nawawi's 40 Hadith")))
    m.get("/api/hadith/bukhari/999999").respond(404, json=error("Hadith not found"))


async def test_personal_endpoints_require_authentication(client):
    for method, path in [
        ("GET", "/api/favorites"),
        ("POST", "/api/favorites"),
        ("DELETE", "/api/favorites/1"),
        ("GET", "/api/history"),
        ("DELETE", "/api/history"),
        ("GET", "/api/collections"),
        ("POST", "/api/collections"),
        ("POST", "/api/collections/1/items"),
    ]:
        assert (await client.request(method, path, json={})).status_code == 401, path


async def test_favorites_flow_with_server_side_reference(client, ummah_mock):
    mock_resources(ummah_mock)
    token = await register(client)
    res = await client.post(
        "/api/favorites",
        json={"resource_type": "quran", "external_resource_id": "2:255", "resource_reference": "FAKE REFERENCE"},
        headers=bearer(token),
    )
    assert res.status_code == 201
    fav = res.json()
    # the client cannot choose the reference: it is derived from the real resource
    assert fav["resource_reference"] == "Al-Baqarah 2:255" and fav["source_metadata"]["surah_name_ar"] == "البقرة"

    dup = await client.post(
        "/api/favorites", json={"resource_type": "quran", "external_resource_id": "2:255"}, headers=bearer(token)
    )
    assert (dup.status_code, dup.json()["error"]["code"]) == (409, "already_favorited")

    await client.post("/api/favorites", json={"resource_type": "dua", "external_resource_id": "19"}, headers=bearer(token))
    listing = (await client.get("/api/favorites", headers=bearer(token))).json()
    assert [f["resource_type"] for f in listing] == ["dua", "quran"]  # newest first
    assert listing[1]["resource"]["arabic"]  # live content attached
    only_duas = (await client.get("/api/favorites?resource_type=dua", headers=bearer(token))).json()
    assert len(only_duas) == 1
    keys = (await client.get("/api/favorites/keys", headers=bearer(token))).json()
    assert {(k["resource_type"], k["external_resource_id"]) for k in keys} == {("quran", "2:255"), ("dua", "19")}

    assert (await client.delete(f"/api/favorites/{fav['id']}", headers=bearer(token))).status_code == 204
    assert (await client.delete(f"/api/favorites/{fav['id']}", headers=bearer(token))).status_code == 404


async def test_cannot_favorite_nonexistent_resources(client, ummah_mock):
    mock_resources(ummah_mock)
    token = await register(client)
    res = await client.post(
        "/api/favorites", json={"resource_type": "hadith", "external_resource_id": "bukhari-999999"}, headers=bearer(token)
    )
    assert res.status_code == 404
    res = await client.post("/api/favorites", json={"resource_type": "fatwa", "external_resource_id": "1"}, headers=bearer(token))
    assert res.status_code == 422


async def test_favorites_survive_an_upstream_outage(client, ummah, ummah_mock):
    mock_resources(ummah_mock)
    token = await register(client)
    await client.post("/api/favorites", json={"resource_type": "dua", "external_resource_id": "19"}, headers=bearer(token))
    ummah_mock.get("/api/duas/19").mock(side_effect=httpx.ConnectError("down"))
    # Drop every cached copy, so the content really cannot be fetched.
    from sqlalchemy import delete

    from app.models import CachedResource

    async with ummah.cache._sessions() as s:
        await s.execute(delete(CachedResource))
        await s.commit()
    ummah.cache.clear_memory()
    listing = (await client.get("/api/favorites", headers=bearer(token))).json()
    assert listing[0]["resource_reference"] == "Sahih Muslim 1342"  # saved reference still listed
    assert listing[0]["resource"] is None  # content honestly reported as unavailable


async def test_users_cannot_access_each_others_data(client, ummah_mock):
    mock_resources(ummah_mock)
    alice = await register(client, "alice", "alice@example.com")
    bob = await register(client, "bob", "bob@example.com")
    fav = (
        await client.post("/api/favorites", json={"resource_type": "dua", "external_resource_id": "19"}, headers=bearer(alice))
    ).json()
    col = (await client.post("/api/collections", json={"name": "Mine"}, headers=bearer(alice))).json()
    await client.post("/api/search", json={"query": "travel"}, headers=bearer(alice))
    hist = (await client.get("/api/history", headers=bearer(alice))).json()["items"][0]

    assert (await client.get("/api/favorites", headers=bearer(bob))).json() == []
    assert (await client.delete(f"/api/favorites/{fav['id']}", headers=bearer(bob))).status_code == 404
    assert (await client.get(f"/api/collections/{col['id']}", headers=bearer(bob))).status_code == 404
    assert (
        await client.post(
            f"/api/collections/{col['id']}/items",
            json={"resource_type": "dua", "external_resource_id": "19"},
            headers=bearer(bob),
        )
    ).status_code == 404
    assert (await client.delete(f"/api/history/{hist['id']}", headers=bearer(bob))).status_code == 404
    assert (await client.get("/api/history", headers=bearer(bob))).json()["total"] == 0


async def test_search_history_recording_paging_and_privacy(client, ummah_mock):
    mock_resources(ummah_mock)
    token = await register(client)
    await client.post("/api/search", json={"query": "patience"})  # anonymous: never stored
    for q in ("travel supplications", "أريد معرفة الأدعية قبل النوم", "gratitude"):
        await client.post("/api/search", json={"query": q}, headers=bearer(token))
    page = (await client.get("/api/history?limit=2", headers=bearer(token))).json()
    assert page["total"] == 3 and [i["original_query"] for i in page["items"]] == ["gratitude", "أريد معرفة الأدعية قبل النوم"]
    assert page["items"][1]["language"] == "ar"
    second = (await client.get("/api/history?limit=2&offset=2", headers=bearer(token))).json()
    assert [i["original_query"] for i in second["items"]] == ["travel supplications"]

    first_id = page["items"][0]["id"]
    assert (await client.delete(f"/api/history/{first_id}", headers=bearer(token))).status_code == 204
    assert (await client.get("/api/history", headers=bearer(token))).json()["total"] == 2

    await client.patch("/api/auth/me", json={"history_enabled": False}, headers=bearer(token))
    await client.post("/api/search", json={"query": "sleep"}, headers=bearer(token))
    assert (await client.get("/api/history", headers=bearer(token))).json()["total"] == 2

    assert (await client.delete("/api/history", headers=bearer(token))).status_code == 204
    assert (await client.get("/api/history", headers=bearer(token))).json()["total"] == 0


async def test_history_is_capped(client, ummah_mock, monkeypatch):
    from app.core.config import get_settings

    mock_resources(ummah_mock)
    monkeypatch.setattr(get_settings(), "history_max_entries", 3)
    monkeypatch.setattr(get_settings(), "search_rate_limit", "100/minute")
    token = await register(client)
    for i in range(5):
        await client.post("/api/search", json={"query": f"travel {i}"}, headers=bearer(token))
    items = (await client.get("/api/history", headers=bearer(token))).json()
    assert items["total"] == 3 and items["items"][0]["original_query"] == "travel 4"


async def test_invalid_token_on_search_is_treated_as_anonymous(client, ummah_mock):
    mock_resources(ummah_mock)
    assert (await client.post("/api/search", json={"query": "travel"}, headers=bearer("garbage"))).status_code == 200


async def test_collections_flow(client, ummah_mock):
    mock_resources(ummah_mock)
    token = await register(client)
    col = await client.post("/api/collections", json={"name": "  Before   sleep "}, headers=bearer(token))
    assert col.status_code == 201 and col.json()["name"] == "Before sleep"
    cid = col.json()["id"]
    dup = await client.post("/api/collections", json={"name": "before SLEEP"}, headers=bearer(token))
    assert (dup.status_code, dup.json()["error"]["code"]) == (409, "collection_exists")
    assert (await client.post("/api/collections", json={"name": "   "}, headers=bearer(token))).status_code == 422

    item = await client.post(
        f"/api/collections/{cid}/items",
        json={"resource_type": "hadith", "external_resource_id": "nawawi-1"},
        headers=bearer(token),
    )
    assert item.status_code == 201 and item.json()["resource_reference"] == "Nawawi's 40 Hadith 1"
    again = await client.post(
        f"/api/collections/{cid}/items",
        json={"resource_type": "hadith", "external_resource_id": "nawawi-1"},
        headers=bearer(token),
    )
    assert again.status_code == 409

    listing = (await client.get("/api/collections", headers=bearer(token))).json()
    assert listing == [{"id": cid, "name": "Before sleep", "created_at": listing[0]["created_at"], "item_count": 1}]
    detail = (await client.get(f"/api/collections/{cid}", headers=bearer(token))).json()
    assert detail["items"][0]["resource"]["collection"]["name_ar"] == "الأربعون النووية"

    iid = detail["items"][0]["id"]
    assert (await client.delete(f"/api/collections/{cid}/items/{iid}", headers=bearer(token))).status_code == 204
    assert (await client.delete(f"/api/collections/{cid}", headers=bearer(token))).status_code == 204
    assert (await client.get(f"/api/collections/{cid}", headers=bearer(token))).status_code == 404


async def test_collection_limit(client, monkeypatch):
    from app.core.config import get_settings

    monkeypatch.setattr(get_settings(), "max_collections_per_user", 2)
    token = await register(client)
    codes = [(await client.post("/api/collections", json={"name": f"c{i}"}, headers=bearer(token))).status_code for i in range(3)]
    assert codes == [201, 201, 409]


async def test_identical_repeated_search_is_recorded_once(client, ummah_mock):
    mock_resources(ummah_mock)
    token = await register(client)
    for q in ("travel", "travel", "sleep", "travel"):
        await client.post("/api/search", json={"query": q}, headers=bearer(token))
    items = (await client.get("/api/history", headers=bearer(token))).json()["items"]
    assert [i["original_query"] for i in items] == ["travel", "sleep", "travel"]
