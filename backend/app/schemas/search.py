"""Search request/response contracts and the validated AI interpretation schema.

`SearchIntent` is the ONLY thing the AI may produce: search metadata. It contains no
religious text, and every field is length- and value-constrained so a malformed or
manipulated model response is rejected (and the keyword fallback used instead).
"""

import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.schemas.resource import DuaResource, HadithResource, QuranResource
from app.services.text import clean_query

ResourceKind = Literal["quran", "dua", "hadith"]
IntentStatus = Literal["ok", "needs_clarification", "requires_scholar"]
IntentKind = Literal["resource_discovery", "educational_discovery", "supplication_request", "ruling_request", "other"]

_SAFE_TERM = re.compile(r"^[\w\s'\-؀-ۿ]{1,40}$", re.UNICODE)


def _clean_terms(values: list[str], max_items: int) -> list[str]:
    out: dict[str, None] = {}
    for v in values:
        v = re.sub(r"\s+", " ", str(v)).strip().lower()
        if v and _SAFE_TERM.match(v):
            out.setdefault(v, None)
    return list(out)[:max_items]


class SearchIntent(BaseModel):
    """Structured interpretation of a user request (from Gemini or the keyword fallback)."""

    language: Literal["ar", "en"]
    status: IntentStatus = "ok"
    topic: str = Field(default="", max_length=60)
    intent: IntentKind = "resource_discovery"
    categories: list[str] = Field(default_factory=list, max_length=5)
    resource_types: list[ResourceKind] = Field(default_factory=list, max_length=3)
    keywords_en: list[str] = Field(default_factory=list, max_length=8)
    keywords_translit: list[str] = Field(default_factory=list, max_length=4)
    keywords_ar: list[str] = Field(default_factory=list, max_length=8)

    @field_validator("topic")
    @classmethod
    def _topic(cls, v: str) -> str:
        v = re.sub(r"\s+", " ", v).strip()
        if v and not _SAFE_TERM.match(v):
            raise ValueError("topic contains unexpected characters")
        return v

    @field_validator("categories")
    @classmethod
    def _cats(cls, v: list[str]) -> list[str]:
        return [c for c in dict.fromkeys(s.strip().lower() for s in v) if re.fullmatch(r"[a-z0-9-]{1,50}", c)]

    @field_validator("resource_types")
    @classmethod
    def _types(cls, v: list[str]) -> list[str]:
        return list(dict.fromkeys(v))

    @field_validator("keywords_en")
    @classmethod
    def _kw_en(cls, v: list[str]) -> list[str]:
        return [k for k in _clean_terms(v, 8) if re.fullmatch(r"[a-z0-9' \-]+", k)]

    @field_validator("keywords_translit")
    @classmethod
    def _kw_tr(cls, v: list[str]) -> list[str]:
        return [k for k in _clean_terms(v, 4) if re.fullmatch(r"[a-z' \-]+", k)]

    @field_validator("keywords_ar")
    @classmethod
    def _kw_ar(cls, v: list[str]) -> list[str]:
        return _clean_terms(v, 8)


class SearchRequest(BaseModel):
    query: str = Field(min_length=2, max_length=300)

    @field_validator("query")
    @classmethod
    def _clean(cls, v: str) -> str:
        v = clean_query(v)
        if len(v) < 2:
            raise ValueError("Query is too short.")
        return v


MatchReason = Literal["topic", "category", "keyword", "synonym"]


class Match(BaseModel):
    score: float
    reasons: list[MatchReason]
    matched_terms: list[str] = []


class RankedQuran(BaseModel):
    resource: QuranResource
    match: Match


class RankedDua(BaseModel):
    resource: DuaResource
    match: Match


class RankedHadith(BaseModel):
    resource: HadithResource
    match: Match


class Interpretation(BaseModel):
    source: Literal["ai", "fallback"]
    language: Literal["ar", "en"]
    status: IntentStatus
    intent: IntentKind
    topic: str
    categories: list[str]
    keywords: list[str]  # the English/transliterated terms actually sent to the content provider
    resource_types: list[ResourceKind]


Notice = Literal["ai_unavailable", "requires_scholar", "needs_clarification"]


class SearchResponse(BaseModel):
    query: str
    interpretation: Interpretation
    notices: list[Notice] = []
    quran: list[RankedQuran] = []
    dua: list[RankedDua] = []
    hadith: list[RankedHadith] = []
    unavailable: list[ResourceKind] = []
