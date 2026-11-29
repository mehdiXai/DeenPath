"""Provider abstraction: any interpreter (Gemini today, another LLM later, or the keyword
fallback) turns a query into a validated `SearchIntent`. Swapping providers needs no other change."""

from dataclasses import dataclass, field
from typing import Protocol

from app.schemas.search import SearchIntent


@dataclass(frozen=True)
class CategoryHint:
    """What interpreters may know about a DeenPath category (from the database)."""

    slug: str
    name_en: str
    name_ar: str
    keywords_en: list[str] = field(default_factory=list)
    keywords_ar: list[str] = field(default_factory=list)
    resource_types: list[str] = field(default_factory=list)
    ummah_dua_category: str | None = None


class AIUnavailable(Exception):
    """The provider could not produce a valid interpretation (timeout, quota, outage, invalid output)."""

    def __init__(self, reason: str):
        super().__init__(reason)
        self.reason = reason


class IntentProvider(Protocol):
    name: str

    async def interpret(self, query: str, categories: list[CategoryHint]) -> SearchIntent: ...
