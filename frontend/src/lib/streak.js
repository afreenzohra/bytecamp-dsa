// Daily-streak tracker persisted in localStorage. When the user is signed in,
// the streak is also pushed up to /api/auth/progress so it survives across
// devices. See /app/backend/auth.py — the server keeps the MAX of any values
// it has seen, so a stale client can never lower a good streak.

import axios from "axios";

const KEY = "jdsa_streak_v1";
const EVT = "jdsa-streak-change";
const API = (process.env.REACT_APP_BACKEND_URL || "") + "/api";

function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function yesterdayISO() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function readStreak() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { count: 0, lastDate: null };
    const parsed = JSON.parse(raw);
    return {
      count: Number(parsed.count) || 0,
      lastDate: parsed.lastDate || null,
    };
  } catch {
    return { count: 0, lastDate: null };
  }
}

function writeStreak(next, { dispatch = true } = {}) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    if (dispatch) window.dispatchEvent(new CustomEvent(EVT, { detail: next }));
  } catch {
    /* ignore quota */
  }
}

// Push the streak to the server (fire-and-forget). Silently no-ops when the
// user isn't signed in — the axios call will get a 401 and we swallow it.
async function pushToServer(next) {
  try {
    await axios.patch(
      `${API}/auth/progress`,
      { streak: next.count, streak_last_date: next.lastDate },
      { withCredentials: true }
    );
  } catch {
    /* not signed in, or offline — local state still wins */
  }
}

// Called on every fresh solve.
export function bumpStreak() {
  const today = todayISO();
  const y = yesterdayISO();
  const cur = readStreak();
  if (cur.lastDate === today) return cur;
  let next;
  if (cur.lastDate === y) {
    next = { count: cur.count + 1, lastDate: today };
  } else {
    next = { count: 1, lastDate: today };
  }
  writeStreak(next);
  pushToServer(next);
  return next;
}

// Called once after login. Merges server streak with local: whichever count is
// higher wins (server is source of truth if both are equal); the later date
// wins for lastDate. Then pushes the merged value back to the server so both
// sides converge.
export async function syncStreakFromServer() {
  try {
    const res = await axios.get(`${API}/auth/progress`, { withCredentials: true });
    const server = {
      count: Number(res.data?.streak) || 0,
      lastDate: res.data?.streak_last_date || null,
    };
    const local = readStreak();
    const merged = {
      count: Math.max(server.count, local.count),
      lastDate:
        server.lastDate && local.lastDate
          ? server.lastDate > local.lastDate
            ? server.lastDate
            : local.lastDate
          : server.lastDate || local.lastDate,
    };
    // If the merged streak's lastDate is BEFORE yesterday, the fire is cold —
    // we still keep the count in the badge, but the next solve will start a
    // fresh streak. Do not overwrite yet.
    writeStreak(merged);
    if (
      merged.count !== server.count ||
      merged.lastDate !== server.lastDate
    ) {
      // We had newer/higher data locally — push it up.
      pushToServer(merged);
    }
    return merged;
  } catch {
    return readStreak();
  }
}

export function isStreakCold() {
  const { lastDate } = readStreak();
  return lastDate !== todayISO() && lastDate !== yesterdayISO();
}

export const STREAK_EVENT = EVT;
