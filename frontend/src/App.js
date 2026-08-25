import { useEffect, useMemo, useState } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import axios from "axios";
import confetti from "canvas-confetti";
import { Toaster } from "sonner";
import "@/App.css";
import { Sidebar } from "@/components/Sidebar";
import { Header } from "@/components/Header";
import { ProgramPage } from "@/components/ProgramPage";
import { HomePage } from "@/components/HomePage";
import { AuthProvider, useAuth } from "@/AuthContext";
import { AuthCallback } from "@/AuthCallback";
import { ThemeProvider, useTheme } from "@/ThemeContext";
import { StreakBadge } from "@/components/StreakBadge";
import { bumpStreak, syncStreakFromServer } from "@/lib/streak";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const SOLVED_KEY = "solvedPrograms";
const DRAFT_CLEANUP_VERSION_KEY = "draftCleanupV2";

/**
 * One-time sweep: wipe any localStorage draft that still contains the
 * visualizer's `trace()` helper. Runs once per browser after the migration.
 */
function cleanupStaleDrafts() {
  if (localStorage.getItem(DRAFT_CLEANUP_VERSION_KEY) === "done") return;
  try {
    const helperRe = /static\s+void\s+trace(Map|Stack|Queue)?\s*\(/;
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("draft:")) keys.push(k);
    }
    let cleared = 0;
    for (const k of keys) {
      const val = localStorage.getItem(k) || "";
      if (helperRe.test(val)) {
        localStorage.removeItem(k);
        cleared++;
      }
    }
    localStorage.setItem(DRAFT_CLEANUP_VERSION_KEY, "done");
    if (cleared > 0) {
      // Fire-and-forget log (no toast — user hasn't seen the app yet)
      console.info(`[jdsa] Cleared ${cleared} stale draft(s) from before the tracer migration.`);
    }
  } catch {
    /* ignore quota / disabled storage */
  }
}

cleanupStaleDrafts();

function loadSolved() {
  try {
    const raw = localStorage.getItem(SOLVED_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

function Shell() {
  const { user } = useAuth();
  const { editorTheme, theme, toggle: toggleTheme } = useTheme();
  const [topics, setTopics] = useState([]);
  const [query, setQuery] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [solved, setSolved] = useState(loadSolved);

  const markSolved = (id) => {
    setSolved((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      localStorage.setItem(SOLVED_KEY, JSON.stringify([...next]));
      // Push to backend if signed in — fire and forget.
      if (user) {
        axios
          .patch(`${API}/auth/progress`, { solved: [id] }, { withCredentials: true })
          .catch(() => {});
      }
      // Milestone confetti: 5th, 10th, 20th — fired from behind the penguin
      // (bottom-right corner) so it looks like the penguin conjured it.
      if ([5, 10, 20].includes(next.size)) {
        setTimeout(() => {
          confetti({
            particleCount: next.size === 20 ? 140 : next.size === 10 ? 100 : 70,
            spread: 90,
            angle: 120,           // aim up-and-left, away from the corner
            startVelocity: 55,
            origin: { x: 0.95, y: 0.92 },
            colors: ["#0055FF", "#2E75FF", "#34D399", "#F59E0B", "#F5F5F5"],
          });
        }, 250);
      }
      // Daily streak: bump if this is a new day, snap to 1 otherwise.
      bumpStreak();
      return next;
    });
  };

  useEffect(() => {
    axios
      .get(`${API}/topics`)
      .then((res) => setTopics(res.data.topics || []))
      .catch((err) => console.error("Failed to load topics", err));
  }, []);

  // On login, pull server-side progress and merge with local (union).
  useEffect(() => {
    if (!user) return;
    axios
      .get(`${API}/auth/progress`, { withCredentials: true })
      .then((res) => {
        const serverSolved = new Set(res.data.solved || []);
        setSolved((prev) => {
          const merged = new Set([...prev, ...serverSolved]);
          localStorage.setItem(SOLVED_KEY, JSON.stringify([...merged]));
          return merged;
        });
      })
      .catch(() => {});
    // Also merge streak between local and server so the flame stays lit
    // across devices.
    syncStreakFromServer();
  }, [user]);

  useEffect(() => {
    // ThemeProvider already persists to localStorage; this is a no-op left as a hook.
  }, [editorTheme]);

  const filteredTopics = useMemo(() => {
    if (!query.trim()) return topics;
    const q = query.toLowerCase();
    return topics
      .map((t) => ({
        ...t,
        programs: t.programs.filter(
          (p) => p.title.toLowerCase().includes(q) || t.title.toLowerCase().includes(q)
        ),
      }))
      .filter((t) => t.programs.length > 0);
  }, [topics, query]);

  return (
    <div className="h-screen w-full flex flex-col bg-[#0A0A0A] text-white overflow-hidden">
      <Header
        query={query}
        setQuery={setQuery}
        onOpenSidebar={() => setSidebarOpen(true)}
        editorTheme={editorTheme}
        setEditorTheme={toggleTheme}
        theme={theme}
        solvedCount={solved.size}
        totalCount={topics.reduce((n, t) => n + t.programs.length, 0)}
      />
      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          topics={filteredTopics}
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          solved={solved}
          query={query}
        />
        <main className="flex-1 overflow-hidden">
          <Routes>
            <Route path="/" element={<HomePage topics={topics} />} />
            <Route
              path="/program/:programId"
              element={<ProgramPage editorTheme={editorTheme} setEditorTheme={toggleTheme} solved={solved} markSolved={markSolved} />}
            />
          </Routes>
        </main>
      </div>
      <StreakBadge />
    </div>
  );
}

function AppRouter() {
  const location = useLocation();
  // Synchronous check during render — beats the /auth/me race in the provider.
  if (location.hash?.includes("session_id=")) {
    return <AuthCallback />;
  }
  return <Shell />;
}

function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
        <Toaster theme="dark" position="bottom-right" />
      </ThemeProvider>
    </BrowserRouter>
  );
}

export default App;
