from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth_deps import AuthContext, get_auth, get_current_user
from app.core.config import get_settings
from app.core.rate_limit import limiter
from app.database.session import get_db
from app.models import User
from app.schemas.auth import (
    AccountDelete,
    LoginRequest,
    PasswordChange,
    ProfileUpdate,
    RegisterRequest,
    TokenResponse,
    UserOut,
)
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])


def get_service(db: AsyncSession = Depends(get_db)) -> AuthService:
    return AuthService(db)


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit(lambda: get_settings().auth_rate_limit)
async def register(request: Request, body: RegisterRequest, svc: AuthService = Depends(get_service)):
    return await svc.register(body)


@router.post("/login", response_model=TokenResponse)
@limiter.limit(lambda: get_settings().auth_rate_limit)
async def login(request: Request, body: LoginRequest, svc: AuthService = Depends(get_service)):
    return await svc.login(body)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(ctx: AuthContext = Depends(get_auth), svc: AuthService = Depends(get_service)) -> Response:
    """Revokes the current token server-side (the client also discards it)."""
    await svc.logout(ctx.claims)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/me", response_model=UserOut)
async def me(user: User = Depends(get_current_user)):
    return user


@router.patch("/me", response_model=UserOut)
async def update_me(body: ProfileUpdate, user: User = Depends(get_current_user), svc: AuthService = Depends(get_service)):
    return await svc.update_profile(user, body)


@router.post("/me/password", status_code=status.HTTP_204_NO_CONTENT)
@limiter.limit(lambda: get_settings().auth_rate_limit)
async def change_password(
    request: Request, body: PasswordChange, user: User = Depends(get_current_user), svc: AuthService = Depends(get_service)
) -> Response:
    await svc.change_password(user, body)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
@limiter.limit(lambda: get_settings().auth_rate_limit)
async def delete_me(
    request: Request, body: AccountDelete, ctx: AuthContext = Depends(get_auth), svc: AuthService = Depends(get_service)
) -> Response:
    """Permanently deletes the account with its favorites, history and collections."""
    await svc.delete_account(ctx.user, body, ctx.claims)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
