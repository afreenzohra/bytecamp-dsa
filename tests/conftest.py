"""
Shared pytest fixtures for auth-gated API testing.

Implements the flow documented in tests/auth_testing.md:
  1. Insert a throwaway test user + session token directly into the test
     database (bypassing the real login/OAuth flow).
  2. Hand that session token to tests so they can call protected endpoints
     with `Authorization: Bearer <session_token>`.
  3. Clean up the test user/session after each test.

Requires: pymongo, requests, python-dotenv (pip install -r requirements-test.txt)
"""
import os
import time
from datetime import datetime, timedelta, timezone
import pytest
from pymongo import MongoClient


def _load_backend_url():
    """
    Read REACT_APP_BACKEND_URL from frontend/.env.
    Per the playbook: NEVER hardcode localhost — tests must hit the same
    external backend URL the frontend actually uses.
    """
    env_override = os.environ.get("REACT_APP_BACKEND_URL")
    if env_override:
        return env_override

    env_path = os.path.join(os.path.dirname(__file__), "..", "frontend", ".env")
    if not os.path.exists(env_path):
        raise RuntimeError(
            f"Could not find frontend/.env at {env_path}. "
            "Set REACT_APP_BACKEND_URL as an environment variable instead."
        )
    with open(env_path) as f:
        for line in f:
            line = line.strip()
            if line.startswith("REACT_APP_BACKEND_URL="):
                return line.split("=", 1)[1].strip().strip('"').strip("'")
    raise RuntimeError("REACT_APP_BACKEND_URL not found in frontend/.env")


@pytest.fixture(scope="session")
def backend_url():
    """External backend base URL, e.g. https://your-app.preview.emergentagent.com"""
    return _load_backend_url().rstrip("/")


@pytest.fixture(scope="session")
def mongo_client():
    mongo_url = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
    client = MongoClient(mongo_url)
    yield client
    client.close()


@pytest.fixture
def test_user_session(mongo_client):
    """
    Creates a throwaway test user + session token directly in the database,
    yields their identifiers, then deletes them afterward so tests never
    leave junk data behind.

    IMPORTANT: TEST_DATABASE_NAME must match the backend's own DB_NAME
    (set in backend/.env) — otherwise the test writes to a different
    database than the one the running server actually reads from, and
    every request will 401 as if the user doesn't exist.
    """
    db_name = os.environ.get("TEST_DATABASE_NAME", "test_database")
    db = mongo_client[db_name]

    ts = int(time.time() * 1000)
    user_id = f"test-user-{ts}"
    session_token = f"test_session_{ts}"
    email = f"test.user.{ts}@example.com"
    now = datetime.now(timezone.utc)

    db.users.insert_one({
        "user_id": user_id,
        "email": email,
        "name": "Test User",
        "picture": "https://via.placeholder.com/150",
        "created_at": now,
        "last_login": now,
    })
    db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_token,
        # Must be a real datetime, not a Unix timestamp float — auth.py's
        # _resolve_user() calls `.tzinfo` on this value directly.
        "expires_at": now + timedelta(days=7),
        "created_at": now,
    })

    yield {"user_id": user_id, "session_token": session_token, "email": email}

    db.users.delete_one({"user_id": user_id})
    db.user_sessions.delete_one({"session_token": session_token})