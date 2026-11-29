import pytest
from sqlalchemy.exc import IntegrityError

from app.models import Favorite, User


async def test_duplicate_favorite_is_rejected_by_database(db_session):
    user = User(username="amina", email="amina@example.com", password_hash="x")
    db_session.add(user)
    await db_session.flush()
    fav = dict(user_id=user.id, resource_type="quran", external_resource_id="2:255", resource_reference="Al-Baqarah 2:255")
    db_session.add(Favorite(**fav))
    await db_session.flush()
    db_session.add(Favorite(**fav))
    with pytest.raises(IntegrityError):
        await db_session.flush()


async def test_invalid_resource_type_is_rejected(db_session):
    user = User(username="omar", email="omar@example.com", password_hash="x")
    db_session.add(user)
    await db_session.flush()
    db_session.add(Favorite(user_id=user.id, resource_type="fatwa", external_resource_id="1", resource_reference="x"))
    with pytest.raises(IntegrityError):
        await db_session.flush()
