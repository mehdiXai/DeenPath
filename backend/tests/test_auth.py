from datetime import UTC, datetime, timedelta

import jwt
import pytest
from sqlalchemy import select

from app.core.config import get_settings
from app.core.security import hash_password, verify_password
from app.models import User
from tests.auth_helpers import PASSWORD, bearer, register


async def test_register_returns_token_and_never_stores_plain_password(client, db_session):
    res = await client.post(
        "/api/auth/register",
        json={"username": "Amina_K", "email": "Amina@Example.COM", "password": PASSWORD, "preferred_language": "ar"},
    )
    assert res.status_code == 201
    body = res.json()
    assert body["token_type"] == "bearer" and body["user"]["username"] == "amina_k"
    assert body["user"]["email"] == "amina@example.com" and body["user"]["preferred_language"] == "ar"
    assert "password" not in str(body["user"])
    user = await db_session.scalar(select(User))
    assert user.password_hash.startswith("$argon2id$") and PASSWORD not in user.password_hash


@pytest.mark.parametrize(
    ("payload", "field"),
    [
        ({"password": "short1"}, "password"),
        ({"password": "onlyletters"}, "password"),
        ({"password": "12345678"}, "password"),
        ({"email": "not-an-email"}, "email"),
        ({"username": "a"}, "username"),
        ({"username": "bad name!"}, "username"),
        ({"preferred_language": "fr"}, "preferred_language"),
    ],
)
async def test_register_validation(client, payload, field):
    data = {"username": "amina", "email": "amina@example.com", "password": PASSWORD, **payload}
    res = await client.post("/api/auth/register", json=data)
    assert res.status_code == 422
    assert field in str(res.json()["error"]["details"])


async def test_duplicate_username_or_email_is_rejected_case_insensitively(client):
    await register(client)
    r1 = await client.post("/api/auth/register", json={"username": "AMINA", "email": "new@example.com", "password": PASSWORD})
    r2 = await client.post("/api/auth/register", json={"username": "new", "email": "AMINA@example.com", "password": PASSWORD})
    assert (r1.status_code, r1.json()["error"]["code"]) == (409, "username_taken")
    assert (r2.status_code, r2.json()["error"]["code"]) == (409, "email_taken")


async def test_login_and_generic_error_messages(client):
    await register(client)
    ok = await client.post("/api/auth/login", json={"email": "AMINA@example.com", "password": PASSWORD})
    assert ok.status_code == 200 and ok.json()["user"]["username"] == "amina"
    wrong = await client.post("/api/auth/login", json={"email": "amina@example.com", "password": "Wrong-pass1"})
    unknown = await client.post("/api/auth/login", json={"email": "ghost@example.com", "password": "Wrong-pass1"})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()  # does not reveal which accounts exist
    assert wrong.headers["www-authenticate"] == "Bearer"


async def test_me_requires_a_valid_token(client):
    token = await register(client)
    assert (await client.get("/api/auth/me", headers=bearer(token))).json()["username"] == "amina"
    assert (await client.get("/api/auth/me")).status_code == 401
    assert (await client.get("/api/auth/me", headers=bearer("garbage"))).status_code == 401
    assert (await client.get("/api/auth/me", headers={"Authorization": f"Basic {token}"})).status_code == 401


async def test_expired_and_tampered_tokens_are_rejected(client):
    token = await register(client)
    claims = jwt.decode(token, options={"verify_signature": False})
    secret = get_settings().jwt_secret_key.get_secret_value()
    expired = jwt.encode({**claims, "exp": datetime.now(UTC) - timedelta(minutes=1)}, secret, algorithm="HS256")
    forged = jwt.encode({**claims, "sub": "999"}, "attacker-secret-key-long-enough-0123456789", algorithm="HS256")
    none_alg = jwt.encode(claims, None, algorithm="none")
    for bad in (expired, forged, none_alg):
        assert (await client.get("/api/auth/me", headers=bearer(bad))).status_code == 401


async def test_logout_revokes_only_that_token(client):
    await register(client)
    t1 = (await client.post("/api/auth/login", json={"email": "amina@example.com", "password": PASSWORD})).json()["access_token"]
    t2 = (await client.post("/api/auth/login", json={"email": "amina@example.com", "password": PASSWORD})).json()["access_token"]
    assert (await client.post("/api/auth/logout", headers=bearer(t1))).status_code == 204
    assert (await client.get("/api/auth/me", headers=bearer(t1))).status_code == 401
    assert (await client.get("/api/auth/me", headers=bearer(t2))).status_code == 200


async def test_profile_update_and_password_change(client):
    token = await register(client)
    res = await client.patch("/api/auth/me", json={"preferred_language": "ar", "history_enabled": False}, headers=bearer(token))
    assert res.json()["preferred_language"] == "ar" and res.json()["history_enabled"] is False
    bad = await client.post(
        "/api/auth/me/password", json={"current_password": "nope", "new_password": "New-pass-123"}, headers=bearer(token)
    )
    assert bad.status_code == 400
    ok = await client.post(
        "/api/auth/me/password", json={"current_password": PASSWORD, "new_password": "New-pass-123"}, headers=bearer(token)
    )
    assert ok.status_code == 204
    assert (
        await client.post("/api/auth/login", json={"email": "amina@example.com", "password": "New-pass-123"})
    ).status_code == 200


async def test_account_deletion_requires_password(client):
    token = await register(client)
    assert (await client.request("DELETE", "/api/auth/me", json={"password": "wrong"}, headers=bearer(token))).status_code == 400
    assert (await client.request("DELETE", "/api/auth/me", json={"password": PASSWORD}, headers=bearer(token))).status_code == 204
    assert (await client.get("/api/auth/me", headers=bearer(token))).status_code == 401
    assert (await client.post("/api/auth/login", json={"email": "amina@example.com", "password": PASSWORD})).status_code == 401


async def test_login_is_rate_limited(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "auth_rate_limit", "3/minute")
    codes = [
        (await client.post("/api/auth/login", json={"email": "x@example.com", "password": "Wrong-pass1"})).status_code
        for _ in range(4)
    ]
    assert codes == [401, 401, 401, 429]


def test_password_hashing_roundtrip():
    h = hash_password("Secret-pass1")
    assert verify_password("Secret-pass1", h) and not verify_password("secret-pass1", h)
    assert not verify_password("anything", None) and not verify_password("anything", "not-a-hash")
