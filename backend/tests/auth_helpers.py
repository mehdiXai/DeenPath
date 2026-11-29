PASSWORD = "Correct-horse1"


async def register(client, username="amina", email="amina@example.com", password=PASSWORD, **extra):
    res = await client.post("/api/auth/register", json={"username": username, "email": email, "password": password, **extra})
    assert res.status_code == 201, res.text
    return res.json()["access_token"]


def bearer(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}
