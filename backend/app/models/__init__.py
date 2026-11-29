"""Import every model here so Alembic autogenerate and metadata.create_all see them."""

from app.models.base import Base
from app.models.cache import CachedResource
from app.models.category import Category, CategoryKeyword
from app.models.personal import Collection, CollectionItem, Favorite, SearchHistory
from app.models.user import RevokedToken, User

__all__ = [
    "Base",
    "CachedResource",
    "Category",
    "CategoryKeyword",
    "Collection",
    "CollectionItem",
    "Favorite",
    "RevokedToken",
    "SearchHistory",
    "User",
]
