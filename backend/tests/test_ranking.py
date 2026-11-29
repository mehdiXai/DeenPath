from app.schemas.resource import DuaCategoryInfo, DuaResource, HadithCollectionInfo, HadithResource, SourceInfo
from app.schemas.search import SearchIntent
from app.services.ranking import RankingContext, rank, score

SRC = SourceInfo(name="test")


def hadith(i, english):
    return HadithResource(
        id=f"bukhari-{i}",
        collection=HadithCollectionInfo(key="bukhari", name="Sahih al-Bukhari"),
        number=i,
        english=english,
        arabic="x",
        reference=f"Sahih al-Bukhari {i}",
        source=SRC,
    )


def dua(i, title, category="travel", translation=""):
    return DuaResource(
        id=str(i),
        title=title,
        category=DuaCategoryInfo(id=category, name=category),
        translation=translation,
        arabic="x",
        source=SRC,
    )


def ctx(**kw):
    base = dict(
        language="en",
        topic="travel",
        resource_types=["dua", "quran", "hadith"],
        keywords_en=["travel", "journey", "trip"],
        keywords_translit=["safar"],
    )
    base.update(kw)
    return RankingContext(SearchIntent.model_validate(base), frozenset({"travel"}))


def test_substring_only_hits_are_dropped():
    # UmmahAPI search is substring-based: "trip" matches "stripped". Such hits are not explainable.
    assert score(hadith(1, "He stripped the branch"), ctx()) is None


def test_reasons_and_order_are_explainable():
    results = rank(
        [
            hadith(1, "A man set out on a journey"),  # keyword ("journey")
            dua(2, "Travel Dua", translation="Glory to Him"),  # category + topic
            hadith(3, "When the Prophet would travel and journey"),  # topic + keywords
        ],
        ctx(),
    )
    assert [r.id for r, _ in results] == ["2", "bukhari-3", "bukhari-1"]
    top = results[0][1]
    assert top.reasons == ["category", "topic", "keyword"] and "travel" in top.matched_terms


def test_transliteration_alone_is_not_enough():
    r = dua(5, "Unrelated", category="food", translation="Bismillah")
    r = r.model_copy(update={"transliteration": "safar"})
    assert score(r, ctx()) is None


def test_ties_keep_upstream_order():
    a, b = hadith(10, "travel"), hadith(11, "travel")
    assert [r.id for r, _ in rank([a, b], ctx())] == ["bukhari-10", "bukhari-11"]
