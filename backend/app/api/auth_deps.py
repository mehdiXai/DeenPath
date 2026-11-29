"""Authentication dependencies: required (`get_current_user`) and optional (`get_optional_user`)."""

from dataclasses import dataclass

from fastapi import Depends, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.security import decode_access_token
from app.database.session import get_db
from app.models import User
from app.repositories.user_repository import UserRepository

bearer = HTTPBearer(auto_error=False)


@dataclass
class AuthContext:
    user: User
    claims: dict


class Unauthorized(AppError):
    status_code = status.HTTP_401_UNAUTHORIZED
    code = "unauthorized"


async def _resolve(credentials: HTTPAuthorizationCredentials | None, db: AsyncSession) -> AuthContext | None:
    if credentials is None or credentials.scheme.lower() != "bearer":
        return None
    claims = decode_access_token(credentials.credentials)
    if claims is None:
        return None
    repo = UserRepository(db)
    if await repo.is_revoked(claims["jti"]):
        return None
    user = await repo.get(int(claims["sub"]))
    return AuthContext(user, claims) if user else None


async def get_auth(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer), db: AsyncSession = Depends(get_db)
) -> AuthContext:
    ctx = await _resolve(credentials, db)
    if ctx is None:
        raise Unauthorized("Please log in to continue.")
    return ctx


async def get_current_user(ctx: AuthContext = Depends(get_auth)) -> User:
    return ctx.user


async def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer), db: AsyncSession = Depends(get_db)
) -> User | None:
    """For public endpoints: an invalid/expired token simply means 'anonymous'."""
    ctx = await _resolve(credentials, db)
    return ctx.user if ctx else None
