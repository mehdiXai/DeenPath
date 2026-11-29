import httpx
import pytest

from app.core.errors import ExternalServiceError
from app.services.ummah_service import UpstreamNotFound
from tests.payloads import SURAHS, ayah, error, ok


async def test_sends_api_key_header_and_unwraps_data(ummah, ummah_mock):
    route = ummah_mock.get("/api/quran/surahs").respond(json=SURAHS)
    surahs = await ummah.surahs()
    assert [s["number"] for s in surahs] == [1, 2, 114]
    assert route.calls.last.request.headers["X-API-Key"] == "test-key"
    assert "test-key" not in str(route.calls.last.request.url)


async def test_cache_hit_avoids_second_network_call(ummah, ummah_mock):
    route = ummah_mock.get("/api/quran/surah/2/ayah/255").respond(json=ayah(2, 255))
    await ummah.ayah(2, 255)
    ummah.cache.clear_memory()  # force the DB layer
    again = await ummah.ayah(2, 255)
    assert again["verse"]["verse_key"] == "2:255"
    assert route.call_count == 1


async def test_retries_temporary_errors_then_succeeds(ummah, ummah_mock):
    route = ummah_mock.get("/api/quran/surahs").mock(
        side_effect=[httpx.Response(503), httpx.ConnectTimeout("slow"), httpx.Response(200, json=SURAHS)]
    )
    assert len(await ummah.surahs()) == 3
    assert route.call_count == 3


async def test_gives_up_after_max_retries(ummah, ummah_mock):
    route = ummah_mock.get("/api/quran/surahs").mock(side_effect=httpx.ReadTimeout("timeout"))
    with pytest.raises(ExternalServiceError):
        await ummah.surahs()
    assert route.call_count == 3  # 1 attempt + 2 retries


async def test_not_found_is_not_retried(ummah, ummah_mock):
    route = ummah_mock.get("/api/duas/99999").respond(404, json=error("Dua not found"))
    with pytest.raises(UpstreamNotFound):
        await ummah.dua(99999)
    assert route.call_count == 1


@pytest.mark.parametrize(
    "body",
    [
        {"success": False, "error": True, "message": "x"},  # error can be a boolean (seen on /api/tafsir)
        {"unexpected": "shape"},
        ok("quran-surahs", {"no_surahs_key": []}),
    ],
)
async def test_malformed_responses_raise_service_error(ummah, ummah_mock, body):
    ummah_mock.get("/api/quran/surahs").respond(json=body)
    with pytest.raises(ExternalServiceError):
        await ummah.surahs()


async def test_non_json_body_raises_service_error(ummah, ummah_mock):
    ummah_mock.get("/api/quran/surahs").respond(200, text="<html>maintenance</html>")
    with pytest.raises(ExternalServiceError):
        await ummah.surahs()


async def test_serves_stale_cache_when_upstream_is_down(ummah, ummah_mock):
    ummah_mock.get("/api/quran/surahs").respond(json=SURAHS)
    await ummah.surahs()
    # Expire everything, then take the API down.
    ummah.cache.now = lambda: __import__("datetime").datetime(2099, 1, 1, tzinfo=__import__("datetime").UTC)
    ummah.cache.clear_memory()
    ummah_mock.get("/api/quran/surahs").mock(side_effect=httpx.ConnectError("down"))
    assert len(await ummah.surahs()) == 3


async def test_stale_cache_is_refreshed_when_upstream_is_up(ummah, ummah_mock):
    import datetime as dt

    ummah_mock.get("/api/quran/surahs").respond(json=SURAHS)
    await ummah.surahs()
    ummah.cache.now = lambda: dt.datetime(2099, 1, 1, tzinfo=dt.UTC)
    ummah.cache.clear_memory()
    updated = ok("quran-surahs", {"surahs": SURAHS["data"]["surahs"][:1]})
    route = ummah_mock.get("/api/quran/surahs").respond(json=updated)
    assert len(await ummah.surahs()) == 1
    assert route.called
