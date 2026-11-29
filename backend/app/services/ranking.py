"""Deterministic, explainable ranking (keyword matching — not semantic AI).

Each result gets a score from simple rules and the reasons that produced it:
  category  +3  dua belongs to the UmmahAPI dua category mapped to a matched DeenPath category
  topic     +3  the interpreted topic word appears in the English text
  keyword   +2  one of the two main keywords appears (whole word)
  synonym   +1  each other keyword that appears (+1 for a transliteration, only as a bonus
                on top of an English match — transliterations alone are not trusted)
  +0.5 if the resource type is the one the user asked for first; +0.5 if an English
  translation is available, +0.25 if the Arabic original is available.
Results with no category/topic/keyword/synonym match are dropped: the content provider uses
substring search ("trip" matches "stripped"), so such hits cannot be explained to the user.
"""

from dataclasses import dataclass

from app.schemas.resource import DuaResource, HadithResource, QuranResource
from app.schemas.search import Match, SearchIntent
from app.services.text import contains_term, english_content_words

REASON_ORDER = ("category", "topic", "keyword", "synonym")


@dataclass(frozen=True)
class RankingContext:
    intent: SearchIntent
    dua_categories: frozenset[str]

    @property
    def topic_terms(self) -> list[str]:
        return english_content_words(self.intent.topic)[:3]

    @property
    def primary(self) -> list[str]:
        return self.intent.keywords_en[:2]

    @property
    def synonyms(self) -> list[str]:
        return self.intent.keywords_en[2:]


def _texts(r) -> tuple[str, str]:
    """(English searchable text, transliteration) for a resource."""
    if isinstance(r, QuranResource):
        return f"{r.translation or ''} {r.surah.name_translation or ''}", r.transliteration or ""
    if isinstance(r, DuaResource):
        cat = r.category.name if r.category and r.category.name else ""
        return f"{r.title} {r.translation or ''} {cat}", r.transliteration or ""
    if isinstance(r, HadithResource):
        return r.english or "", ""
    return "", ""


def score(resource, ctx: RankingContext) -> Match | None:
    text, translit = _texts(resource)
    points, reasons, terms = 0.0, set(), []

    if isinstance(resource, DuaResource) and resource.category and resource.category.id in ctx.dua_categories:
        points += 3
        reasons.add("category")
    for t in ctx.topic_terms:
        if contains_term(text, t):
            points += 3
            reasons.add("topic")
            terms.append(t)
            break
    for k in ctx.primary:
        if contains_term(text, k):
            points += 2
            reasons.add("keyword")
            terms.append(k)
    for k in ctx.synonyms:
        if contains_term(text, k):
            points += 1
            reasons.add("synonym")
            terms.append(k)
    if not reasons:
        return None
    for k in ctx.intent.keywords_translit:
        if k and k.replace(" ", "") in translit.lower().replace(" ", ""):
            points += 1
            terms.append(k)
    if ctx.intent.resource_types[:1] == [resource.type]:
        points += 0.5
    if getattr(resource, "translation", None) or getattr(resource, "english", None):
        points += 0.5
    if getattr(resource, "arabic", None):
        points += 0.25
    ordered = [r for r in REASON_ORDER if r in reasons]
    return Match(score=round(points, 2), reasons=ordered, matched_terms=list(dict.fromkeys(terms)))


def rank(resources: list, ctx: RankingContext, limit: int = 20) -> list[tuple[object, Match]]:
    scored = [(i, r, m) for i, r in enumerate(resources) if (m := score(r, ctx)) is not None]
    scored.sort(key=lambda x: (-x[2].score, x[0]))  # stable: upstream order breaks ties
    return [(r, m) for _, r, m in scored[:limit]]
