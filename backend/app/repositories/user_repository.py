from datetime import UTC, datetime

from sqlalchemy import delete, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import RevokedToken, User


class UserRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get(self, user_id: int) -> User | None:
        return await self.session.get(User, user_id)

    async def get_by_email(self, email: str) -> User | None:
        return await self.session.scalar(select(User).where(func.lower(User.email) == email.lower()))

    async def find_conflicts(self, username: str, email: str) -> list[str]:
        rows = await self.session.execute(
            select(User.username, User.email).where(
                or_(func.lower(User.username) == username.lower(), func.lower(User.email) == email.lower())
            )
        )
        fields = set()
        for u, e in rows:
            if u.lower() == username.lower():
                fields.add("username")
            if e.lower() == email.lower():
                fields.add("email")
        return sorted(fields)

    async def add(self, user: User) -> User:
        self.session.add(user)
        await self.session.flush()
        return user

    async def is_revoked(self, jti: str) -> bool:
        return await self.session.get(RevokedToken, jti) is not None

    async def revoke(self, jti: str, expires_at: datetime) -> None:
        if not await self.is_revoked(jti):
            self.session.add(RevokedToken(jti=jti, expires_at=expires_at))
        # Housekeeping: expired revocations are useless (the token is expired anyway).
        await self.session.execute(delete(RevokedToken).where(RevokedToken.expires_at < datetime.now(UTC)))
