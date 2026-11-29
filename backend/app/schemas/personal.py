from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.resource import Resource

ResourceKind = Literal["quran", "dua", "hadith"]


class ResourceRef(BaseModel):
    """What clients send to save a resource. Reference and metadata are resolved server-side."""

    resource_type: ResourceKind
    external_resource_id: str = Field(min_length=1, max_length=40)


class SavedItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    resource_type: ResourceKind
    external_resource_id: str
    resource_reference: str
    source_metadata: dict
    created_at: datetime
    # Live content, fetched from UmmahAPI (cached); null if temporarily unavailable.
    resource: Resource | None = None


class FavoriteKey(BaseModel):
    id: int
    resource_type: ResourceKind
    external_resource_id: str


class HistoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    original_query: str
    language: Literal["ar", "en"]
    detected_topic: str | None
    created_at: datetime


class HistoryPage(BaseModel):
    items: list[HistoryOut]
    total: int


class CollectionCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)

    @field_validator("name")
    @classmethod
    def _name(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v:
            raise ValueError("Name is required.")
        return v


class CollectionOut(BaseModel):
    id: int
    name: str
    created_at: datetime
    item_count: int


class CollectionDetail(BaseModel):
    id: int
    name: str
    created_at: datetime
    items: list[SavedItemOut]
