import json

from app.services.ai_providers.base import AIUnavailable, CategoryHint


def load_hints() -> list[CategoryHint]:
    from app.database.seed import load_seed

    return [
        CategoryHint(
            slug=c["slug"],
            name_en=c["name_en"],
            name_ar=c["name_ar"],
            keywords_en=c["keywords"]["en"],
            keywords_ar=c["keywords"]["ar"],
            resource_types=c["resource_types"],
            ummah_dua_category=c["ummah_dua_category"],
        )
        for c in load_seed()
    ]


class FakeProvider:
    """Stands in for Gemini: returns a fixed raw JSON dict, or raises AIUnavailable."""

    name = "fake"

    def __init__(self, payload: dict | None = None, error: str | None = None):
        self.payload, self.error, self.calls = payload, error, []

    async def interpret(self, query, categories):
        from app.schemas.search import SearchIntent

        self.calls.append(query)
        if self.error:
            raise AIUnavailable(self.error)
        return SearchIntent.model_validate(self.payload)


def gemini_body(intent: dict, finish="STOP") -> dict:
    return {
        "candidates": [
            {"content": {"parts": [{"text": json.dumps(intent, ensure_ascii=False)}], "role": "model"}, "finishReason": finish}
        ],
        "modelVersion": "test",
    }
