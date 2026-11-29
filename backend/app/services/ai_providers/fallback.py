"""Deterministic keyword interpreter used when Gemini is unavailable or not configured.

It matches the query against the bilingual category keywords stored in the database
(plus English content words of the query). It is plain keyword matching — not semantic AI —
and is described as such in the UI.
"""

import re

from app.schemas.search import SearchIntent
from app.services.ai_providers.base import CategoryHint
from app.services.text import (
    EN_STOPWORDS,
    arabic_stems,
    contains_term,
    detect_language,
    english_content_words,
    normalize_arabic,
    tokens,
)

RULING_EN = re.compile(
    r"\b(haram|halal|fatwa|ruling|permissible|impermissible|forbidden|makruh|allowed to|is it (a )?sin)\b", re.I
)
RULING_AR = {"حرام", "حلال", "فتوي", "فتوى", "يجوز", "جائز", "مكروه", "حكم", "محرم"}

TYPE_CUES = {
    "dua": (
        {"dua", "duas", "supplication", "supplications", "adhkar", "dhikr"},
        {"دعاء", "ادعيه", "الادعيه", "اذكار", "الدعاء", "ذكر", "الاذكار"},
    ),
    "quran": (
        {"verse", "verses", "ayah", "ayat", "quran", "quranic", "surah"},
        {"ايه", "ايات", "الايات", "قران", "القران", "قرانيه", "سوره"},
    ),
    "hadith": ({"hadith", "hadiths", "sunnah", "prophet"}, {"حديث", "احاديث", "الاحاديث", "السنه", "النبي"}),
}


def _en_forms(token: str) -> set[str]:
    forms = {token}
    for suffix in ("ing", "s", "ed"):
        if token.endswith(suffix) and len(token) - len(suffix) >= 3:
            forms.add(token[: -len(suffix)])
    if token.endswith("ling"):  # travelling -> travel
        forms.add(token[:-4])
    return forms


class KeywordFallbackProvider:
    name = "fallback"

    async def interpret(self, query: str, categories: list[CategoryHint]) -> SearchIntent:
        return self.interpret_sync(query, categories)

    def interpret_sync(self, query: str, categories: list[CategoryHint]) -> SearchIntent:
        lang = detect_language(query)
        # Strip diacritics first: they are combining marks, which would otherwise split Arabic words.
        toks = tokens(normalize_arabic(query))
        en_forms = set().union(*(_en_forms(t) for t in toks)) if toks else set()
        ar_forms = set().union(*(arabic_stems(t) for t in toks)) if toks else set()
        norm_query = normalize_arabic(query.lower())

        scored: list[tuple[int, CategoryHint]] = []
        for cat in categories:
            score = 0
            for kw in cat.keywords_en + [cat.name_en.lower()]:
                kw = kw.lower()
                if kw in EN_STOPWORDS:  # e.g. "learn": a request verb, not a topic
                    continue
                if (" " in kw and contains_term(query, kw)) or kw in en_forms:
                    score += 1
            for kw in cat.keywords_ar + [cat.name_ar]:
                nkw = normalize_arabic(kw)
                if (" " in nkw and nkw in norm_query) or (arabic_stems(nkw) & ar_forms):
                    score += 1
            if score:
                scored.append((score, cat))
        scored.sort(key=lambda s: -s[0])
        matched = [c for _, c in scored[:3]]

        keywords: list[str] = []
        for cat in matched[:2]:
            keywords += cat.keywords_en[:3]
        if lang == "en":
            keywords += english_content_words(query)[:3]
        keywords = [k for k in dict.fromkeys(k.lower() for k in keywords) if not RULING_EN.fullmatch(k)][:6]

        ruling = bool(RULING_EN.search(query)) or bool(RULING_AR & ar_forms)
        types = self._types(toks, ar_forms, matched)
        status = "requires_scholar" if ruling else ("ok" if keywords else "needs_clarification")
        topic = matched[0].name_en.lower() if matched else (keywords[0] if keywords else "")

        return SearchIntent(
            language=lang,
            status=status,
            topic=topic,
            intent="ruling_request" if ruling else ("supplication_request" if types[:1] == ["dua"] else "resource_discovery"),
            categories=[c.slug for c in matched],
            resource_types=types,
            keywords_en=keywords,
            keywords_ar=[kw for c in matched[:2] for kw in c.keywords_ar[:2]],
        )

    @staticmethod
    def _types(toks: list[str], ar_forms: set[str], matched: list[CategoryHint]) -> list[str]:
        cued = [t for t, (en, ar) in TYPE_CUES.items() if (set(toks) & en) or (ar_forms & ar)]
        rest: list[str] = []
        for cat in matched:
            rest += cat.resource_types
        ordered = list(dict.fromkeys(cued + rest + ["quran", "dua", "hadith"]))
        return ordered[:3]
