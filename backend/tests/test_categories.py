from sqlalchemy import func, select

from app.database.seed import load_seed, seed_categories
from app.models import CategoryKeyword


async def test_list_categories_returns_seeded_bilingual_data(client, db_session):
    await seed_categories(db_session)
    res = await client.get("/api/categories")
    assert res.status_code == 200
    body = res.json()
    assert len(body) == len(load_seed()) == 16
    assert [c["slug"] for c in body][:3] == ["patience", "gratitude", "forgiveness"]
    travel = next(c for c in body if c["slug"] == "travel")
    assert travel["name_ar"] == "السفر"
    assert travel["ummah_dua_category"] == "travel"
    assert "السفر" in travel["keywords"]["ar"] and "travel" in travel["keywords"]["en"]


async def test_get_category_by_slug_and_404(client, db_session):
    await seed_categories(db_session)
    assert (await client.get("/api/categories/sleep")).json()["name_en"] == "Sleep"
    res = await client.get("/api/categories/unknown")
    assert res.status_code == 404
    assert res.json()["error"]["code"] == "not_found"
    assert (await client.get("/api/categories/BAD$slug")).status_code == 422


async def test_seed_is_idempotent_and_updates_keywords(db_session):
    await seed_categories(db_session)
    count = await db_session.scalar(select(func.count()).select_from(CategoryKeyword))
    await seed_categories(db_session)
    assert await db_session.scalar(select(func.count()).select_from(CategoryKeyword)) == count

    data = load_seed()
    data[0]["keywords"] = {"en": ["patience"], "ar": ["الصبر"]}
    await seed_categories(db_session, data)
    res = await db_session.scalar(select(func.count()).select_from(CategoryKeyword))
    assert res == count - (len(load_seed()[0]["keywords"]["en"]) + len(load_seed()[0]["keywords"]["ar"])) + 2


async def test_inactive_category_is_hidden(client, db_session):
    data = load_seed()[:2]
    data[1]["is_active"] = False
    await seed_categories(db_session, data)
    slugs = [c["slug"] for c in (await client.get("/api/categories")).json()]
    assert slugs == ["patience"]
