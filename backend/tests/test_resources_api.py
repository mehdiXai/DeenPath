import httpx

from app.database.seed import seed_categories
from tests.payloads import COLLECTIONS, SURAHS, ayah, dua, error, hadith, ok


def mock_meta(m):
    m.get("/api/quran/surahs").respond(json=SURAHS)
    m.get("/api/hadith/collections").respond(json=COLLECTIONS)


async def test_quran_detail_is_normalized_with_navigation(client, ummah_mock):
    mock_meta(ummah_mock)
    ummah_mock.get("/api/quran/surah/2/ayah/255").respond(json=ayah(2, 255))
    res = await client.get("/api/resources/quran/2:255")
    assert res.status_code == 200
    body = res.json()
    r = body["resource"]
    assert r["type"] == "quran" and r["surah"]["name_ar"] == "البقرة"
    assert r["translation_source"] == "Saheeh International" and r["audio_url"].endswith("002255.mp3")
    assert body["navigation"] == {"prev": "2:254", "next": "2:256"}
    assert "max-age" in res.headers["cache-control"]


async def test_quran_navigation_crosses_surah_boundaries(client, ummah_mock):
    mock_meta(ummah_mock)
    ummah_mock.get("/api/quran/surah/2/ayah/1").respond(json=ayah(2, 1))
    ummah_mock.get("/api/quran/surah/114/ayah/6").respond(json=ayah(114, 6, "An-Nas", "الناس"))
    assert (await client.get("/api/resources/quran/2:1")).json()["navigation"] == {"prev": "1:7", "next": "2:2"}
    assert (await client.get("/api/resources/quran/114:6")).json()["navigation"] == {"prev": "114:5", "next": None}


async def test_invalid_ids_return_404_without_calling_upstream(client, ummah_mock):
    for path in [
        "/api/resources/quran/0:1",
        "/api/resources/quran/115:1",
        "/api/resources/quran/abc",
        "/api/resources/dua/abc",
        "/api/resources/hadith/bukhari",
        "/api/resources/hadith/BUK-1",
    ]:
        res = await client.get(path)
        assert res.status_code == 404, path
        assert res.json()["error"]["code"] == "not_found"
    assert not ummah_mock.calls
    assert (await client.get("/api/resources/fatwa/1")).status_code == 422


async def test_upstream_404_and_400_map_to_404(client, ummah_mock):
    ummah_mock.get("/api/quran/surah/2/ayah/999").respond(400, json=error("Invalid ayah reference"))
    ummah_mock.get("/api/hadith/nope/1").respond(404, json=error("Invalid collection"))
    assert (await client.get("/api/resources/quran/2:999")).status_code == 404
    assert (await client.get("/api/resources/hadith/nope-1")).status_code == 404


async def test_upstream_outage_returns_503_with_safe_message(client, ummah_mock):
    ummah_mock.get("/api/duas/19").mock(side_effect=httpx.ConnectTimeout("timeout"))
    res = await client.get("/api/resources/dua/19")
    assert res.status_code == 503
    err = res.json()["error"]
    assert err["code"] == "content_unavailable" and "ummah.test" not in err["message"]


async def test_hadith_missing_fields_are_left_empty(client, ummah_mock):
    mock_meta(ummah_mock)
    ummah_mock.get("/api/hadith/nawawi/1").respond(
        json=ok(
            "hadith",
            {
                "id": "nawawi-1",
                "collection": "nawawi",
                "collection_name": "Nawawi's 40 Hadith",
                "hadithnumber": 1,
                "arabic": None,
                "english": "Actions are by intentions",
                "grade": None,
            },
        )
    )
    body = (await client.get("/api/resources/hadith/nawawi-1")).json()
    assert body["resource"]["arabic"] is None and body["resource"]["grade"] is None
    assert body["navigation"] == {"prev": None, "next": "nawawi-2"}


async def test_daily_is_cached_for_the_day(client, ummah_mock):
    q = ummah_mock.get("/api/quran/random").respond(json=ok("quran-random", ayah(2, 45)["data"]))
    ummah_mock.get("/api/duas/random").respond(json=ok("duas-random", dua(5, "evening", "Evening Protection")))
    ummah_mock.get("/api/hadith/random").respond(json=ok("hadith-random", hadith("dehlawi", 40, "Shah Waliullah's 40 Hadith")))
    first = (await client.get("/api/resources/daily")).json()
    second = (await client.get("/api/resources/daily")).json()
    assert first == second and q.call_count == 1
    assert first["quran"]["id"] == "2:45" and first["dua"]["title"] == "Evening Protection"


async def test_daily_survives_a_partial_outage(client, ummah_mock):
    ummah_mock.get("/api/quran/random").respond(json=ok("quran-random", ayah(2, 45)["data"]))
    ummah_mock.get("/api/duas/random").mock(side_effect=httpx.ConnectError("down"))
    ummah_mock.get("/api/hadith/random").respond(json=ok("hadith-random", hadith()))
    body = (await client.get("/api/resources/daily")).json()
    assert body["quran"] and body["hadith"] and body["dua"] is None


async def test_related_dua_uses_same_category(client, ummah_mock):
    ummah_mock.get("/api/duas/19").respond(json=ok("dua", dua(19)))
    ummah_mock.get("/api/duas/category/travel").respond(
        json=ok(
            "duas-category", {"category": "travel", "total": 3, "duas": [dua(19), dua(20, title="Return"), dua(21, title="Town")]}
        )
    )
    body = (await client.get("/api/resources/related/dua/19")).json()
    assert body["relation"] == "same_category" and [d["id"] for d in body["items"]] == ["20", "21"]


async def test_related_quran_returns_adjacent_verses(client, ummah_mock):
    mock_meta(ummah_mock)
    for n in (254, 255, 256):
        ummah_mock.get(f"/api/quran/surah/2/ayah/{n}").respond(json=ayah(2, n))
    body = (await client.get("/api/resources/related/quran/2:255")).json()
    assert body["relation"] == "adjacent_verses" and [r["id"] for r in body["items"]] == ["2:254", "2:256"]


async def test_featured_skips_unavailable_items(client, ummah_mock):
    ummah_mock.get("/api/quran/surah/2/ayah/255").respond(json=ayah(2, 255))
    ummah_mock.get("/api/duas/19").respond(500)
    ummah_mock.get("/api/hadith/nawawi/1").respond(json=ok("hadith", hadith("nawawi", 1, "Nawawi's 40 Hadith")))
    body = (await client.get("/api/resources/featured")).json()
    assert [r["type"] for r in body] == ["quran", "hadith"]


async def test_tafsir_includes_source_and_author(client, ummah_mock):
    ummah_mock.get("/api/tafsir/muyassar/surah/2/ayah/255").respond(
        json=ok(
            "tafsir-ayah",
            {
                "verse_key": "2:255",
                "tafsir": {
                    "key": "muyassar",
                    "name": "Tafsir Muyassar",
                    "language": "arabic",
                    "author": "Ministry of Islamic Affairs, Saudi Arabia",
                    "text": "الله الذي...",
                },
            },
        )
    )
    body = (await client.get("/api/resources/quran/2:255/tafsir/muyassar")).json()
    assert body["tafsir"]["author"].startswith("Ministry") and body["text"] == "الله الذي..."
    assert (await client.get("/api/resources/quran/2:255/tafsir/BAD!")).status_code == 404


async def test_category_resources_use_english_keywords_and_dua_category(client, db_session, ummah_mock):
    await seed_categories(db_session)
    mock_meta(ummah_mock)
    quran = ummah_mock.get("/api/quran/search").respond(
        json=ok(
            "quran-search",
            {
                "results": [
                    {
                        "verse_key": "2:45",
                        "surah_number": 2,
                        "surah_name": "Al-Baqarah",
                        "ayah": 45,
                        "arabic": "وَٱسْتَعِينُوا۟",
                        "translation": "seek help through patience",
                        "translation_source": "sahih_international",
                    }
                ]
            },
        )
    )
    ummah_mock.get("/api/duas/category/travel").respond(json=ok("duas-category", {"duas": [dua(19)]}))
    ummah_mock.get("/api/duas/search").respond(json=ok("duas-search", {"results": [dua(19), dua(22, title="Journey")]}))
    ummah_mock.get("/api/hadith/search").mock(side_effect=httpx.ConnectError("down"))

    body = (await client.get("/api/categories/travel/resources")).json()
    assert quran.calls.last.request.url.params["q"] in {"travel", "journey", "traveling"}
    assert all(not any("؀" <= ch <= "ۿ" for ch in c.request.url.params["q"]) for c in quran.calls)
    assert [d["id"] for d in body["dua"]] == ["19", "22"]  # de-duplicated
    assert body["quran"][0]["surah"]["name_ar"] == "البقرة"
    assert body["hadith"] == [] and body["unavailable"] == ["hadith"]  # failure reported, not hidden
