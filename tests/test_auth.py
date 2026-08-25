"""
Auth-gated API tests, converted from tests/auth_testing.md into runnable
pytest cases. Run with: pytest tests/test_auth.py -v

Covers the playbook's checklist:
  - /api/auth/me returns user data (not 401) for a valid session
  - /api/auth/me correctly rejects requests with no/invalid token
  - progress endpoints are reachable with a valid session
  - solved items written via PATCH actually persist on the next GET
"""
import requests


def _auth_headers(session_token):
    return {"Authorization": f"Bearer {session_token}"}


def test_auth_me_returns_user_data(backend_url, test_user_session):
    resp = requests.get(
        f"{backend_url}/api/auth/me",
        headers=_auth_headers(test_user_session["session_token"]),
    )
    assert resp.status_code == 200, (
        f"Expected 200 from /api/auth/me, got {resp.status_code}: {resp.text}"
    )
    data = resp.json()
    assert data.get("user_id") == test_user_session["user_id"]
    assert data.get("email") == test_user_session["email"]


def test_auth_me_rejects_missing_token(backend_url):
    resp = requests.get(f"{backend_url}/api/auth/me")
    assert resp.status_code == 401, (
        f"Expected 401 with no Authorization header, got {resp.status_code}"
    )


def test_auth_me_rejects_invalid_token(backend_url):
    resp = requests.get(
        f"{backend_url}/api/auth/me",
        headers=_auth_headers("not-a-real-session-token"),
    )
    assert resp.status_code == 401, (
        f"Expected 401 with a bogus token, got {resp.status_code}"
    )


def test_get_progress_authenticated(backend_url, test_user_session):
    # Progress lives under the auth router: /api/auth/progress, not /api/progress.
    resp = requests.get(
        f"{backend_url}/api/auth/progress",
        headers=_auth_headers(test_user_session["session_token"]),
    )
    assert resp.status_code == 200, (
        f"Expected 200 from /api/auth/progress, got {resp.status_code}: {resp.text}"
    )


def test_patch_progress_persists_solved(backend_url, test_user_session):
    headers = _auth_headers(test_user_session["session_token"])

    patch_resp = requests.patch(
        f"{backend_url}/api/auth/progress",
        headers=headers,
        json={"solved": ["array-max-min"]},
    )
    assert patch_resp.status_code == 200, (
        f"Expected 200 from PATCH /api/auth/progress, got {patch_resp.status_code}: "
        f"{patch_resp.text}"
    )

    get_resp = requests.get(f"{backend_url}/api/auth/progress", headers=headers)
    assert get_resp.status_code == 200
    solved = get_resp.json().get("solved", [])
    assert "array-max-min" in solved, (
        f"Expected 'array-max-min' to persist in solved list, got: {solved}"
    )