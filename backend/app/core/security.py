"""Password hashing (Argon2id) and JWT access tokens.

- Passwords are never stored or logged in plain text.
- Tokens are short-lived HS256 JWTs with a unique `jti`; logout revokes that jti.
"""

import logging
import secrets
import uuid
from datetime import UTC, datetime, timedelta

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

from app.core.config import get_settings

logger = logging.getLogger(__name__)

_hasher = PasswordHasher()  # argon2id with library-recommended parameters
# Used to spend the same time verifying when a user does not exist (limits account enumeration by timing).
_DUMMY_HASH = _hasher.hash(secrets.token_urlsafe(16))

_ephemeral_secret: str | None = None


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str | None) -> bool:
    try:
        return _hasher.verify(password_hash or _DUMMY_HASH, password) and password_hash is not None
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def needs_rehash(password_hash: str) -> bool:
    return _hasher.check_needs_rehash(password_hash)


def _secret() -> str:
    global _ephemeral_secret
    configured = get_settings().jwt_secret_key.get_secret_value()
    if configured:
        return configured
    if get_settings().environment == "production":
        raise RuntimeError("JWT_SECRET_KEY must be set in production")
    if _ephemeral_secret is None:
        logger.warning("JWT_SECRET_KEY is not set; using a random key (tokens reset on restart)")
        _ephemeral_secret = secrets.token_urlsafe(48)
    return _ephemeral_secret


def create_access_token(user_id: int) -> tuple[str, datetime]:
    s = get_settings()
    now = datetime.now(UTC)
    expires = now + timedelta(minutes=s.access_token_expire_minutes)
    claims = {"sub": str(user_id), "iat": now, "exp": expires, "jti": uuid.uuid4().hex, "typ": "access"}
    return jwt.encode(claims, _secret(), algorithm=s.jwt_algorithm), expires


def decode_access_token(token: str) -> dict | None:
    """Return the claims of a valid token, or None (expired, tampered, wrong type...)."""
    try:
        claims = jwt.decode(
            token,
            _secret(),
            algorithms=[get_settings().jwt_algorithm],
            options={"require": ["exp", "iat", "sub", "jti"]},
        )
    except jwt.PyJWTError:
        return None
    if claims.get("typ") != "access" or not str(claims.get("sub", "")).isdigit():
        return None
    return claims
