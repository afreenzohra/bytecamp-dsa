"""Emergent Google Auth integration for JavaDSA Lab.

Flow:
1. Frontend redirects the user to https://auth.emergentagent.com/?redirect=<current-origin>/dashboard
2. Emergent Auth returns the user to /dashboard#session_id=<one-time-id>
3. Frontend calls POST /api/auth/session with that session_id
4. Backend calls Emergent's /session-data with the session_id, gets a 7-day session_token
5. Backend stores the session in Mongo, sets an httpOnly cookie, returns the user
6. All subsequent /api/auth/me + protected calls read the cookie (or the Bearer header)
"""
import os
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

import httpx
from fastapi import APIRouter, HTTPException, Request, Response, Depends
from pydantic import BaseModel

EMERGENT_SESSION_URL = "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data"
SESSION_TTL_DAYS = 7
COOKIE_NAME = "session_token"

auth_router = APIRouter(prefix="/api/auth")


class SessionRequest(BaseModel):
    session_id: str


class UserOut(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None


def _cookie_kwargs():
    return dict(
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=SESSION_TTL_DAYS * 24 * 60 * 60,
    )


async def _get_session_token(request: Request) -> Optional[str]:
    """Cookie first, then Authorization header — never use FastAPI's HTTPAuthorizationCredentials."""
    token = request.cookies.get(COOKIE_NAME)
    if token:
        return token
    auth = request.headers.get("authorization") or ""
    if auth.lower().startswith("bearer "):
        return auth[7:].strip()
    return None


async def _resolve_user(request: Request, db) -> Optional[dict]:
    token = await _get_session_token(request)
    if not token:
        return None
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        return None
    expires_at = session.get("expires_at")
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at and expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at and expires_at < datetime.now(timezone.utc):
        return None
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    return user


def make_auth_router(db):
    """Bind the router to the app's shared db handle."""

    async def current_user(request: Request) -> dict:
        user = await _resolve_user(request, db)
        if not user:
            raise HTTPException(status_code=401, detail="Not authenticated")
        return user

    @auth_router.post("/session", response_model=UserOut)
    async def create_session(payload: SessionRequest, response: Response):
        # Exchange the one-time session_id from Emergent Auth for a session_token.
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get(
                EMERGENT_SESSION_URL,
                headers={"X-Session-ID": payload.session_id},
            )
        if resp.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid session_id")
        data = resp.json()

        email = data["email"]
        name = data.get("name") or email.split("@")[0]
        picture = data.get("picture")
        session_token = data["session_token"]

        # Upsert the user by email (Emergent returns a stable Google identity).
        existing = await db.users.find_one({"email": email}, {"_id": 0})
        if existing:
            user_id = existing["user_id"]
            await db.users.update_one(
                {"user_id": user_id},
                {"$set": {"name": name, "picture": picture, "last_login": datetime.now(timezone.utc)}},
            )
        else:
            user_id = f"user_{uuid.uuid4().hex[:12]}"
            await db.users.insert_one({
                "user_id": user_id,
                "email": email,
                "name": name,
                "picture": picture,
                "created_at": datetime.now(timezone.utc),
                "last_login": datetime.now(timezone.utc),
            })

        # Persist the session and set the cookie.
        await db.user_sessions.insert_one({
            "user_id": user_id,
            "session_token": session_token,
            "expires_at": datetime.now(timezone.utc) + timedelta(days=SESSION_TTL_DAYS),
            "created_at": datetime.now(timezone.utc),
        })
        response.set_cookie(COOKIE_NAME, session_token, **_cookie_kwargs())

        return UserOut(user_id=user_id, email=email, name=name, picture=picture)

    @auth_router.get("/me", response_model=UserOut)
    async def me(user: dict = Depends(current_user)):
        return UserOut(
            user_id=user["user_id"],
            email=user["email"],
            name=user["name"],
            picture=user.get("picture"),
        )

    @auth_router.post("/logout")
    async def logout(request: Request, response: Response):
        token = await _get_session_token(request)
        if token:
            await db.user_sessions.delete_one({"session_token": token})
        response.delete_cookie(COOKIE_NAME, path="/")
        return {"ok": True}

    # ── Per-user progress ─────────────────────────────────────────────
    class ProgressPatch(BaseModel):
        solved: Optional[list] = None
        streak: Optional[int] = None
        streak_last_date: Optional[str] = None  # ISO date "YYYY-MM-DD"

    class ProgressOut(BaseModel):
        solved: list
        streak: int
        streak_last_date: Optional[str] = None
        updated_at: Optional[str] = None

    @auth_router.get("/progress", response_model=ProgressOut)
    async def get_progress(user: dict = Depends(current_user)):
        doc = await db.user_progress.find_one({"user_id": user["user_id"]}, {"_id": 0})
        if not doc:
            return ProgressOut(solved=[], streak=0, streak_last_date=None)
        return ProgressOut(
            solved=doc.get("solved", []),
            streak=doc.get("streak", 0),
            streak_last_date=doc.get("streak_last_date"),
            updated_at=(doc.get("updated_at") or datetime.now(timezone.utc)).isoformat()
            if not isinstance(doc.get("updated_at"), str)
            else doc.get("updated_at"),
        )

    @auth_router.patch("/progress", response_model=ProgressOut)
    async def patch_progress(patch: ProgressPatch, user: dict = Depends(current_user)):
        existing = await db.user_progress.find_one(
            {"user_id": user["user_id"]}, {"_id": 0}
        ) or {"solved": [], "streak": 0}
        if patch.solved is not None:
            merged = sorted(set(existing.get("solved", []) + list(patch.solved)))
        else:
            merged = existing.get("solved", [])
        # Streak: take the MAX so the fire doesn't drop if a client sends stale data.
        streak = existing.get("streak", 0)
        if patch.streak is not None:
            streak = max(streak, int(patch.streak))
        # Streak date: take the LATER date if provided.
        last_date = existing.get("streak_last_date")
        if patch.streak_last_date:
            if not last_date or patch.streak_last_date > last_date:
                last_date = patch.streak_last_date

        update = {
            "solved": merged,
            "streak": streak,
            "updated_at": datetime.now(timezone.utc),
        }
        if last_date is not None:
            update["streak_last_date"] = last_date

        await db.user_progress.update_one(
            {"user_id": user["user_id"]},
            {"$set": update},
            upsert=True,
        )
        return ProgressOut(
            solved=merged,
            streak=streak,
            streak_last_date=last_date,
            updated_at=datetime.now(timezone.utc).isoformat(),
        )

    return auth_router
