import logging

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.database.session import get_db

logger = logging.getLogger(__name__)
router = APIRouter(tags=["health"])


class HealthResponse(BaseModel):
    status: str
    version: str
    database: str
    ai_configured: bool


@router.get("/health", response_model=HealthResponse)
async def health(db: AsyncSession = Depends(get_db), settings: Settings = Depends(get_settings)) -> HealthResponse:
    """Liveness + database connectivity check used by the frontend and docker-compose."""
    try:
        await db.execute(text("SELECT 1"))
        db_status = "ok"
    except Exception:  # noqa: BLE001 - report, never leak connection details
        logger.exception("Database health check failed")
        db_status = "unavailable"
    return HealthResponse(
        status="ok" if db_status == "ok" else "degraded",
        version=settings.app_version,
        database=db_status,
        ai_configured=settings.ai_enabled,
    )
