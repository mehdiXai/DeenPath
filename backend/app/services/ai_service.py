"""DeenPath AI Search Assistant: turns a natural-language request into validated search metadata.

Flow: primary provider (Gemini) → on ANY failure or invalid output → keyword fallback.
The application therefore keeps working without AI. Interpretations are cached in memory only
(never in the database), so anonymous queries are not persisted.
"""

import hashlib
import logging
import time
from collections import OrderedDict
from dataclasses import dataclass

from app.schemas.search import SearchIntent
from app.services.ai_providers.base import AIUnavailable, CategoryHint, IntentProvider
from app.services.ai_providers.fallback import KeywordFallbackProvider
from app.services.text import detect_language, english_content_words

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class InterpretationResult:
    intent: SearchIntent
    source: str  # "ai" | "fallback"
    ai_failed: bool  # True when AI was expected but unavailable/invalid


class SearchInterpreter:
    def __init__(
        self,
        primary: IntentProvider | None,
        fallback: KeywordFallbackProvider | None = None,
        cache_ttl_seconds: int = 3600,
        cache_size: int = 500,
    ):
        self.primary = primary
        self.fallback = fallback or KeywordFallbackProvider()
        self._ttl = cache_ttl_seconds
        self._size = cache_size
        self._cache: OrderedDict[str, tuple[float, InterpretationResult]] = OrderedDict()

    async def interpret(self, query: str, categories: list[CategoryHint]) -> InterpretationResult:
        key = hashlib.sha256(query.strip().lower().encode()).hexdigest()
        cached = self._cache.get(key)
        if cached and cached[0] > time.monotonic():
            return cached[1]

        result: InterpretationResult | None = None
        if self.primary is not None:
            try:
                intent = await self.primary.interpret(query, categories)
                result = InterpretationResult(self._post_process(intent, query, categories), "ai", False)
            except AIUnavailable as exc:
                logger.warning("AI interpretation unavailable (%s); using keyword fallback", exc.reason)
        if result is None:
            intent = await self.fallback.interpret(query, categories)
            result = InterpretationResult(self._post_process(intent, query, categories), "fallback", self.primary is not None)

        # Only cache successful AI results, so a recovered AI is used again immediately.
        if result.source == "ai":
            self._cache[key] = (time.monotonic() + self._ttl, result)
            self._cache.move_to_end(key)
            while len(self._cache) > self._size:
                self._cache.popitem(last=False)
        return result

    @staticmethod
    def _post_process(intent: SearchIntent, query: str, categories: list[CategoryHint]) -> SearchIntent:
        """Enforce invariants regardless of provider: known categories only, deterministic language,
        and usable English keywords (the content provider only searches English/transliteration)."""
        known = {c.slug: c for c in categories}
        cats = [c for c in intent.categories if c in known]
        keywords = list(intent.keywords_en)
        if not keywords:
            for slug in cats[:2]:
                keywords += known[slug].keywords_en[:3]
        if not keywords and detect_language(query) == "en":
            keywords = english_content_words(query)[:4]
        status = intent.status
        if status == "ok" and not keywords and not intent.keywords_translit:
            status = "needs_clarification"
        return intent.model_copy(
            update={
                "language": detect_language(query),
                "categories": cats,
                "keywords_en": list(dict.fromkeys(keywords))[:8],
                "resource_types": intent.resource_types or ["quran", "dua", "hadith"],
                "status": status,
            }
        )
