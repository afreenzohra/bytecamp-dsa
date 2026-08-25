import { Search, Menu, Sun, Moon, Terminal, LogOut } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/AuthContext";

export function Header({ query, setQuery, onOpenSidebar, editorTheme, setEditorTheme, solvedCount = 0, totalCount = 0 }) {
  const { user, login, logout } = useAuth();
  const pct = totalCount > 0 ? Math.round((solvedCount / totalCount) * 100) : 0;
  const R = 10;
  const C = 2 * Math.PI * R;
  const dash = (pct / 100) * C;
  return (
    <header
      data-testid="app-header"
      className="h-14 flex items-center gap-3 md:gap-6 px-3 md:px-5 border-b border-[#262626] bg-[#0F0F0F] shrink-0"
    >
      <button
        onClick={onOpenSidebar}
        data-testid="mobile-menu-btn"
        className="md:hidden text-zinc-400 hover:text-white"
        aria-label="Open sidebar"
      >
        <Menu size={20} />
      </button>

      <Link to="/" data-testid="brand-link" className="flex items-center gap-2 group">
        <div className="w-7 h-7 flex items-center justify-center border border-[#333] group-hover:border-[#0055FF] transition-colors">
          <Terminal size={14} className="text-white" />
        </div>
        <div className="hidden sm:flex flex-col leading-tight">
          <span className="text-[13px] font-semibold tracking-tight">JavaDSA Lab</span>
          <span className="text-[10px] text-zinc-500 tracking-widest uppercase">
            Learn by running
          </span>
        </div>
      </Link>

      <div className="flex-1 max-w-xl mx-auto md:mx-0">
        <div className="relative">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
          />
          <input
            type="text"
            data-testid="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search programs (e.g. palindrome, merge sort)"
            className="w-full h-9 bg-[#1A1A1A] border border-[#262626] rounded-none pl-9 pr-3 text-[13px] text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-[#0055FF] transition-colors"
          />
        </div>
      </div>

      <div
        data-testid="progress-ring"
        title={`${solvedCount} of ${totalCount} solved`}
        className="hidden sm:flex items-center gap-2 h-9 px-2.5 border border-[#262626] text-zinc-300"
      >
        <svg width="24" height="24" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r={R} stroke="#262626" strokeWidth="2.5" fill="none" />
          <circle
            cx="12"
            cy="12"
            r={R}
            stroke="#0055FF"
            strokeWidth="2.5"
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${C}`}
            transform="rotate(-90 12 12)"
            style={{ transition: "stroke-dasharray 0.5s ease" }}
          />
        </svg>
        <span className="mono text-[11px] text-zinc-300">
          {solvedCount}
          <span className="text-zinc-600">/{totalCount}</span>
        </span>
      </div>

      <button
        onClick={() => setEditorTheme()}
        data-testid="theme-toggle-btn"
        title={`Theme: ${editorTheme === "vs-dark" ? "Dark" : "Light"} — click to switch the whole app`}
        className="hidden md:flex items-center gap-2 h-9 px-3 border border-[#262626] hover:border-[#0055FF] text-zinc-300 text-[12px] transition-colors"
      >
        {editorTheme === "vs-dark" ? <Sun size={14} /> : <Moon size={14} />}
        <span className="mono uppercase tracking-wider">
          {editorTheme === "vs-dark" ? "Dark" : "Light"}
        </span>
      </button>

      {user ? (
        <div className="flex items-center gap-2" data-testid="user-menu">
          <div
            className="hidden sm:flex items-center gap-2 h-9 pl-1.5 pr-2.5 border border-[#262626]"
            title={user.email}
          >
            {user.picture ? (
              <img
                src={user.picture}
                alt=""
                className="w-6 h-6 rounded-full"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-6 h-6 rounded-full bg-[#0055FF] flex items-center justify-center text-[10px] font-medium">
                {user.name?.[0]?.toUpperCase() || "?"}
              </div>
            )}
            <span className="mono text-[11px] text-zinc-300 max-w-[100px] truncate">
              {user.name}
            </span>
          </div>
          <button
            onClick={logout}
            data-testid="logout-btn"
            title="Sign out"
            className="h-9 w-9 flex items-center justify-center border border-[#262626] hover:border-red-400 text-zinc-400 hover:text-red-300 transition-colors"
          >
            <LogOut size={14} />
          </button>
        </div>
      ) : (
        <button
          onClick={login}
          data-testid="signin-btn"
          className="h-9 px-3 flex items-center gap-2 border border-[#0055FF] bg-[#0055FF]/10 hover:bg-[#0055FF]/20 text-white text-[11px] font-medium uppercase tracking-wider transition-colors"
        >
          <svg width="14" height="14" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.5H42V20.4H24v7.2h11.3c-1.6 4.5-5.9 7.6-11.3 7.6c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.1-5.1C33.9 6.1 29.2 4 24 4C13 4 4 13 4 24s9 20 20 20s20-9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
            <path fill="#FF3D00" d="M6.3 14.7l5.9 4.3c1.6-3.9 5.3-6.6 9.8-6.6c3 0 5.8 1.1 7.9 3l5.1-5.1C33.9 6.1 29.2 4 24 4C16.3 4 9.7 8.4 6.3 14.7z"/>
            <path fill="#4CAF50" d="M24 44c5.1 0 9.7-2 13.2-5.2l-6.1-5.1c-2 1.4-4.5 2.3-7.1 2.3c-5.4 0-10-3.5-11.6-8.4l-5.9 4.6C9.5 39.5 16.1 44 24 44z"/>
            <path fill="#1976D2" d="M43.6 20.5H42V20.4H24v7.2h11.3c-.8 2.2-2.2 4.1-4 5.5v.1l6.1 5.1C37 40.1 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
          </svg>
          Sign in
        </button>
      )}
    </header>
  );
}
