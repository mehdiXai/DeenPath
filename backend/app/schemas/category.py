from pydantic import BaseModel, ConfigDict, Field


class CategoryKeywords(BaseModel):
    en: list[str] = Field(default_factory=list)
    ar: list[str] = Field(default_factory=list)


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    slug: str
    name_en: str
    name_ar: str
    description_en: str
    description_ar: str
    resource_types: list[str]
    ummah_dua_category: str | None
    icon: str | None
    keywords: CategoryKeywords

    @classmethod
    def from_model(cls, category) -> "CategoryOut":
        kw = CategoryKeywords()
        for k in sorted(category.keywords, key=lambda k: (k.position or 0, k.id or 0)):
            (kw.ar if k.language == "ar" else kw.en).append(k.keyword)
        return cls(
            slug=category.slug,
            name_en=category.name_en,
            name_ar=category.name_ar,
            description_en=category.description_en,
            description_ar=category.description_ar,
            resource_types=list(category.resource_types or []),
            ummah_dua_category=category.ummah_dua_category,
            icon=category.icon,
            keywords=kw,
        )
