from datetime import UTC, datetime

from fastapi import status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.security import create_access_token, hash_password, needs_rehash, verify_password
from app.models import User
from app.repositories.user_repository import UserRepository
from app.schemas.auth import (
    AccountDelete,
    LoginRequest,
    PasswordChange,
    ProfileUpdate,
    RegisterRequest,
    TokenResponse,
    UserOut,
)

INVALID_CREDENTIALS = "Invalid email or password."


class AuthService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.users = UserRepository(session)

    def _token(self, user: User) -> TokenResponse:
        token, expires = create_access_token(user.id)
        return TokenResponse(access_token=token, expires_at=expires, user=UserOut.model_validate(user))

    async def register(self, data: RegisterRequest) -> TokenResponse:
        conflicts = await self.users.find_conflicts(data.username, data.email)
        if conflicts:
            raise AppError(
                "An account with these details already exists.",
                code=f"{conflicts[0]}_taken",
                status_code=status.HTTP_409_CONFLICT,
            )
        user = User(
            username=data.username,
            email=data.email,
            password_hash=hash_password(data.password),
            preferred_language=data.preferred_language,
        )
        try:
            await self.users.add(user)
            await self.session.commit()
        except IntegrityError as exc:  # concurrent registration with the same details
            await self.session.rollback()
            raise AppError(
                "An account with these details already exists.", code="account_exists", status_code=status.HTTP_409_CONFLICT
            ) from exc
        await self.session.refresh(user)
        return self._token(user)

    async def login(self, data: LoginRequest) -> TokenResponse:
        user = await self.users.get_by_email(data.email)
        # verify_password runs even for unknown emails, so timing does not reveal which accounts exist
        if not verify_password(data.password, user.password_hash if user else None) or user is None:
            raise AppError(INVALID_CREDENTIALS, code="invalid_credentials", status_code=status.HTTP_401_UNAUTHORIZED)
        if needs_rehash(user.password_hash):
            user.password_hash = hash_password(data.password)
            await self.session.commit()
        return self._token(user)

    async def logout(self, claims: dict) -> None:
        await self.users.revoke(claims["jti"], datetime.fromtimestamp(claims["exp"], UTC))
        await self.session.commit()

    async def update_profile(self, user: User, data: ProfileUpdate) -> User:
        if data.preferred_language is not None:
            user.preferred_language = data.preferred_language
        if data.history_enabled is not None:
            user.history_enabled = data.history_enabled
        await self.session.commit()
        await self.session.refresh(user)
        return user

    async def change_password(self, user: User, data: PasswordChange) -> None:
        if not verify_password(data.current_password, user.password_hash):
            raise AppError("Current password is incorrect.", code="invalid_password", status_code=status.HTTP_400_BAD_REQUEST)
        user.password_hash = hash_password(data.new_password)
        await self.session.commit()

    async def delete_account(self, user: User, data: AccountDelete, claims: dict) -> None:
        if not verify_password(data.password, user.password_hash):
            raise AppError("Password is incorrect.", code="invalid_password", status_code=status.HTTP_400_BAD_REQUEST)
        await self.users.revoke(claims["jti"], datetime.fromtimestamp(claims["exp"], UTC))
        await self.session.delete(user)  # favorites, history and collections cascade
        await self.session.commit()
