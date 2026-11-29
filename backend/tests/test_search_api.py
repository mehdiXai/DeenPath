"""End-to-end search tests: interpretation → UmmahAPI (mocked) → normalization → ranking → response."""

import httpx
import pytest

from app.core.config import get_settings
from app.database.seed import seed_categories
from tests.helpers_search import FakeProvider
from tests.payloads import SURAHS, dua, hadith, ok

TRAVEL_INTENT = {
    "language": "ar",
    "status": "ok",
    "topic": "travel supplications",
    "intent": "supplication_request",
    "categories": ["travel"],
    "resource_types": ["dua", "quran", "hadith"],
    "keywords_en": ["travel", "journey"],
    "keywords_translit": ["safar"],
    "keywords_ar": ["السفر"],
}


def mock_ummah(m):
    m.get("/api/quran/surahs").respond(json=SURAHS)
    m.get("/api/quran/search").respond(
        json=ok(
            "quran-search",
            {
                "results": [
                    {
                        "verse_key": "2:184",
                        "surah_number": 2,
                        "surah_name": "Al-Baqarah",
                        "ayah": 184,
                        "arabic": "أَيَّامًا",
                        "translation": "whoever among you is ill or on a journey",
                        "translation_source": "sahih_international",
                    },
                    {
                        "verse_key": "2:999",
                        "surah_number": 2,
                        "surah_name": "Al-Baqarah",
                        "ayah": 999,
                        "arabic": "x",
                        "translation": "the stripped branches",
                        "translation_source": "sahih_international",
                    },
                ]
            },
        )
    )
    m.get("/api/duas/category/travel").respond(
        json=ok("duas-category", {"duas": [dua(19), dua(20, title="Returning From Travel")]})
    )
    m.get("/api/duas/search").respond(json=ok("duas-search", {"results": [dua(19)]}))
    m.get("/api/hadith/search").respond(
        json=ok(
            "hadith-search",
            {"hadiths": [{**hadith("bukhari", 1086), "english": "The Prophet said: travel is a piece of torment"}]},
        )
    )


@pytest.fixture
def interpreter_primary():
    return FakeProvider(TRAVEL_INTENT)


async def test_arabic_query_full_pipeline(client, db_session, ummah_mock, interpreter_primary):
    await seed_categories(db_session)
    mock_ummah(ummah_mock)
    res = await client.post("/api/search", json={"query": "سأذهب في رحلة غداً، ما الأدعية التي يمكنني قراءتها؟"})
    assert res.status_code == 200
    body = res.json()
    i = body["interpretation"]
    assert i["source"] == "ai" and i["language"] == "ar" and i["keywords"] == ["travel", "journey"]
    assert body["notices"] == []
    # UmmahAPI was only ever queried with English terms
    assert all(c.request.url.params.get("q", "travel").isascii() for c in ummah_mock.calls)
    # Normalized + ranked + explained
    assert [d["resource"]["id"] for d in body["dua"]] == ["19", "20"]
    assert body["dua"][0]["match"]["reasons"][0] == "category"
    assert [q["resource"]["id"] for q in body["quran"]] == ["2:184"]  # "stripped" substring hit dropped
    assert body["quran"][0]["resource"]["surah"]["name_ar"] == "البقرة"
    assert body["hadith"][0]["resource"]["reference"] == "Sahih al-Bukhari 1086"


@pytest.mark.parametrize("interpreter_primary", [FakeProvider(error="http_503")])
async def test_english_query_with_ai_down_uses_fallback(client, db_session, ummah_mock, interpreter_primary):
    await seed_categories(db_session)
    mock_ummah(ummah_mock)
    body = (await client.post("/api/search", json={"query": "I am traveling tomorrow. What supplications can I read?"})).json()
    assert body["interpretation"]["source"] == "fallback"
    assert body["notices"] == ["ai_unavailable"]
    assert body["interpretation"]["resource_types"][0] == "dua"
    assert len(body["dua"]) == 2


@pytest.mark.parametrize(
    "interpreter_primary",
    [
        FakeProvider(
            {
                **TRAVEL_INTENT,
                "language": "en",
                "status": "requires_scholar",
                "intent": "ruling_request",
                "topic": "music",
                "categories": [],
                "keywords_en": ["music"],
            }
        )
    ],
)
async def test_ruling_requests_carry_a_scholar_notice(client, db_session, ummah_mock, interpreter_primary):
    await seed_categories(db_session)
    mock_ummah(ummah_mock)
    body = (await client.post("/api/search", json={"query": "Is music haram?"})).json()
    assert "requires_scholar" in body["notices"]


@pytest.mark.parametrize(
    "interpreter_primary", [FakeProvider({**TRAVEL_INTENT, "status": "needs_clarification", "categories": [], "keywords_en": []})]
)
async def test_unclear_requests_do_not_call_upstream(client, db_session, ummah_mock, interpreter_primary):
    await seed_categories(db_session)
    body = (await client.post("/api/search", json={"query": "hmm"})).json()
    assert body["notices"] == ["needs_clarification"] and body["interpretation"]["keywords"] == []
    assert body["quran"] == body["dua"] == body["hadith"] == []
    assert not ummah_mock.calls


async def test_upstream_outage_is_reported_per_type(client, db_session, ummah_mock):
    await seed_categories(db_session)
    mock_ummah(ummah_mock)
    ummah_mock.get("/api/hadith/search").mock(side_effect=httpx.ConnectError("down"))
    body = (await client.post("/api/search", json={"query": "travel supplications"})).json()
    assert body["unavailable"] == ["hadith"] and body["dua"]


@pytest.mark.parametrize("payload", [{"query": "a"}, {"query": "x" * 301}, {"query": "  \u200b \n "}, {}, {"q": "travel"}])
async def test_invalid_queries_are_rejected(client, payload):
    res = await client.post("/api/search", json=payload)
    assert res.status_code == 422 and res.json()["error"]["code"] == "validation_error"


async def test_search_is_rate_limited(client, db_session, ummah_mock, monkeypatch):
    await seed_categories(db_session)
    mock_ummah(ummah_mock)
    monkeypatch.setattr(get_settings(), "search_rate_limit", "2/minute")
    codes = [(await client.post("/api/search", json={"query": "travel"})).status_code for _ in range(3)]
    assert codes == [200, 200, 429]
    res = await client.post("/api/search", json={"query": "travel"})
    assert res.json()["error"]["code"] == "rate_limited" and res.headers["retry-after"] == "60"
