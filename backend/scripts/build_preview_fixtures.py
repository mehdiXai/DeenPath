"""Build test fixtures from REAL saved UmmahAPI responses.

Usage: python scripts/build_preview_fixtures.py <dir-with-raw-json> <output.json>

Texts are copied verbatim through the same normalizers the backend uses; nothing is typed by hand.
The fixtures are removed from the UI once live endpoints exist (Phase 3).
"""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.normalizers import (  # noqa: E402
    normalize_dua,
    normalize_hadith,
    normalize_quran_search_hit,
    normalize_quran_verse,
)


def main(raw_dir: Path, out: Path) -> None:
    def data(name: str) -> dict:
        return json.loads((raw_dir / name).read_text(encoding="utf-8"))["data"]

    surahs = {s["number"]: s for s in data("api_quran_surahs.json")["surahs"]}
    dump = lambda r: r.model_dump(mode="json")  # noqa: E731

    fixtures = {
        "_note": "Real UmmahAPI responses captured 2026-11-29, normalized. Preview only (Phase 2).",
        "daily": {
            "quran": dump(normalize_quran_verse(data("api_quran_random.json"))),
            "dua": dump(normalize_dua(data("api_duas_random.json"))),
            "hadith": dump(normalize_hadith(data("api_hadith_random.json"))),
        },
        "featured": [
            dump(normalize_quran_verse(data("api_quran_surah_2_ayah_255.json"))),
            dump(normalize_dua(data("api_duas_19.json"))),
            dump(normalize_hadith(data("api_hadith_nawawi_1.json"))),
        ],
        "search": {
            "query": "patience",
            "quran": [
                dump(normalize_quran_search_hit(h, surahs)) for h in data("api_quran_search_q_patience.json")["results"][:6]
            ],
            "dua": [dump(normalize_dua(d)) for d in data("api_duas_search_q_patience.json")["results"]],
            "hadith": [
                dump(normalize_hadith(h)) for h in data("api_hadith_search_q_patience_collection_nawawi.json")["hadiths"][:3]
            ],
        },
        "extra": [dump(normalize_quran_verse(data("api_quran_surah_2_ayah_153.json")))],
    }
    out.write_text(json.dumps(fixtures, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"wrote {out}")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
