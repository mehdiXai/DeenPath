import httpx
import pytest
import respx
from pydantic import ValidationError

from app.schemas.search import SearchIntent
from app.services.ai_providers.base import AIUnavailable
from app.services.ai_providers.fallback import KeywordFallbackProvider
from app.services.ai_providers.gemini import GeminiProvider, load_system_prompt
from app.services.ai_service import SearchInterpreter
from tests.helpers_search import FakeProvider, gemini_body, load_hints

GEMINI_URL = "https://gemini.test/v1beta/models/test-model:generateContent"
VALID = {
    "language": "en",
    "status": "ok",
    "topic": "patience",
    "intent": "educational_discovery",
    "categories": ["patience"],
    "resource_types": ["quran", "hadith"],
    "keywords_en": ["patience", "patient"],
    "keywords_translit": ["sabr"],
    "keywords_ar": ["الصبر"],
}


@pytest.fixture
async def gemini():
    async with httpx.AsyncClient() as http:
        yield GeminiProvider(http, api_key="secret-key", model="test-model", base_url="https://gemini.test/v1beta", retry_delay=0)


# --- schema validation ---------------------------------------------------------------


def test_system_prompt_contains_the_mandatory_rules():
    prompt = load_system_prompt()
    for sentence in [
        "You are not a religious scholar, fatwa provider, or source of Islamic rulings.",
        "Never generate, modify, reconstruct, or invent Quranic verses, Hadiths, Duas, or religious references.",
        "Return only valid JSON matching the required schema.",
        "classify it as a request requiring a qualified human source",
    ]:
        assert sentence in prompt


@pytest.mark.parametrize(
    "bad",
    [
        {**VALID, "status": "maybe"},
        {**VALID, "language": "fr"},
        {**VALID, "resource_types": ["fatwa"]},
        {**VALID, "topic": "x" * 61},
        {**VALID, "topic": "<script>alert(1)</script>"},
        {k: v for k, v in VALID.items() if k != "language"},
    ],
)
def test_malformed_intents_are_rejected(bad):
    with pytest.raises(ValidationError):
        SearchIntent.model_validate(bad)


def test_intent_keywords_are_sanitised():
    intent = SearchIntent.model_validate(
        {**VALID, "keywords_en": ["Patience", "patience", "sabr!!", "ok word", "الصبر"], "categories": ["Patience", "BAD SLUG"]}
    )
    assert intent.keywords_en == ["patience", "ok word"]
    assert intent.categories == ["patience"]


# --- Gemini provider (HTTP mocked) ---------------------------------------------------


@respx.mock
async def test_gemini_success_and_request_shape(gemini):
    route = respx.post(GEMINI_URL).respond(json=gemini_body(VALID))
    intent = await gemini.interpret("I want to learn about patience", load_hints())
    assert intent.topic == "patience"
    req = route.calls.last.request
    assert req.headers["x-goog-api-key"] == "secret-key" and "secret-key" not in str(req.url)
    body = __import__("json").loads(req.content)
    system = body["systemInstruction"]["parts"][0]["text"]
    assert "You are a search-intent interpretation assistant for DeenPath." in system
    assert "- travel (Travel / السفر)" in system  # allowed slugs come from the database
    assert "<<<\nI want to learn about patience\n>>>" in body["contents"][0]["parts"][0]["text"]
    assert body["generationConfig"]["responseMimeType"] == "application/json"


@respx.mock
async def test_gemini_retries_once_on_503(gemini):
    route = respx.post(GEMINI_URL).mock(side_effect=[httpx.Response(503), httpx.Response(200, json=gemini_body(VALID))])
    assert (await gemini.interpret("q", [])).status == "ok"
    assert route.call_count == 2


@pytest.mark.parametrize(
    ("response", "reason"),
    [
        (httpx.Response(429), "http_429"),
        (httpx.Response(400, json={"error": {"message": "API key not valid"}}), "http_400"),
        (httpx.Response(200, json=gemini_body({**VALID, "status": "maybe"})), "invalid_output"),
        (
            httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "not json"}]}, "finishReason": "STOP"}]}),
            "invalid_output",
        ),
        (httpx.Response(200, json={"promptFeedback": {"blockReason": "SAFETY"}}), "blocked"),
        (httpx.Response(200, json=gemini_body(VALID, finish="SAFETY")), "finish_safety"),
        (httpx.Response(200, json={"candidates": []}), "no_candidates"),
        (httpx.Response(200, text="<html>"), "invalid_json"),
    ],
)
@respx.mock
async def test_gemini_failures_raise_ai_unavailable(gemini, response, reason):
    respx.post(GEMINI_URL).mock(return_value=response)
    with pytest.raises(AIUnavailable) as exc:
        await gemini.interpret("q", [])
    assert exc.value.reason == reason


@respx.mock
async def test_gemini_timeout(gemini):
    respx.post(GEMINI_URL).mock(side_effect=httpx.ReadTimeout("slow"))
    with pytest.raises(AIUnavailable, match="timeout"):
        await gemini.interpret("q", [])


# --- keyword fallback ----------------------------------------------------------------


@pytest.mark.parametrize(
    ("query", "category", "first_type"),
    [
        ("I am traveling tomorrow. What supplications can I read?", "travel", "dua"),
        ("I want to learn more about patience in Islam.", "patience", None),
        ("I am looking for Quranic verses about gratitude.", "gratitude", "quran"),
        ("I want to find supplications before sleeping.", "sleep", "dua"),
        ("I want to learn about kindness towards parents.", "parents", None),
        ("سأذهب في رحلة غداً، ما الأدعية التي يمكنني قراءتها؟", "travel", "dua"),
        ("أريد معرفة المزيد عن الصبر في الإسلام.", "patience", None),
        ("أبحث عن آيات قرآنية تتحدث عن الشكر.", "gratitude", "quran"),
        ("أريد معرفة الأدعية قبل النوم.", "sleep", "dua"),
        ("أريد التعرف على بر الوالدين.", "parents", None),
        ("أريد آيات عن الصَّبْرِ", "patience", "quran"),  # diacritics are normalised for matching
    ],
)
def test_fallback_understands_the_brief_examples(query, category, first_type):
    intent = KeywordFallbackProvider().interpret_sync(query, load_hints())
    assert intent.status == "ok" and intent.categories[0] == category
    assert intent.keywords_en and all(k.isascii() for k in intent.keywords_en)
    if first_type:
        assert intent.resource_types[0] == first_type


@pytest.mark.parametrize("query", ["Is listening to music haram?", "ما حكم الموسيقى؟", "Can you give me a fatwa on this?"])
def test_fallback_flags_ruling_requests(query):
    intent = KeywordFallbackProvider().interpret_sync(query, load_hints())
    assert intent.status == "requires_scholar" and "haram" not in intent.keywords_en


def test_fallback_asks_for_clarification_on_unmatched_arabic():
    assert KeywordFallbackProvider().interpret_sync("كلام غير مفهوم تماما", load_hints()).status == "needs_clarification"


# --- interpreter orchestration -------------------------------------------------------


async def test_interpreter_falls_back_when_ai_fails():
    result = await SearchInterpreter(FakeProvider(error="timeout")).interpret("supplications for travel", load_hints())
    assert result.source == "fallback" and result.ai_failed and result.intent.categories == ["travel"]


async def test_interpreter_without_ai_key_uses_fallback():
    result = await SearchInterpreter(None).interpret("patience", load_hints())
    assert result.source == "fallback" and not result.ai_failed


async def test_interpreter_enforces_invariants_on_ai_output():
    fake = FakeProvider({**VALID, "language": "en", "categories": ["patience", "invented-slug"], "keywords_en": []})
    result = await SearchInterpreter(fake).interpret("أريد آيات عن الصبر", load_hints())
    intent = result.intent
    assert intent.language == "ar"  # detected deterministically, not trusted from the model
    assert intent.categories == ["patience"]  # unknown slug dropped
    assert intent.keywords_en[:2] == ["patience", "patient"]  # filled from the category


async def test_interpreter_caches_only_successful_ai_results():
    fake = FakeProvider(VALID)
    interp = SearchInterpreter(fake)
    await interp.interpret("Patience ", load_hints())
    await interp.interpret("patience", load_hints())
    assert len(fake.calls) == 1
    failing = FakeProvider(error="http_503")
    interp2 = SearchInterpreter(failing)
    await interp2.interpret("patience", load_hints())
    await interp2.interpret("patience", load_hints())
    assert len(failing.calls) == 2  # failures are retried on the next search
