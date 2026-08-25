import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { API } from "@/App";
import { useAuth } from "@/AuthContext";

/**
 * Handles the return from Emergent Auth.
 * URL fragment format:  /#session_id=<id>
 *
 * REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
 */
export function AuthCallback() {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const hasProcessed = useRef(false);

  useEffect(() => {
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const raw = window.location.hash || "";
    const match = raw.match(/session_id=([^&]+)/);
    const sessionId = match ? decodeURIComponent(match[1]) : null;

    (async () => {
      if (!sessionId) {
        navigate("/", { replace: true });
        return;
      }
      try {
        const res = await axios.post(
          `${API}/auth/session`,
          { session_id: sessionId },
          { withCredentials: true }
        );
        // Merge any locally solved programs into the account (nothing lost).
        try {
          const local = JSON.parse(localStorage.getItem("solvedPrograms") || "[]");
          if (Array.isArray(local) && local.length > 0) {
            await axios.patch(
              `${API}/auth/progress`,
              { solved: local },
              { withCredentials: true }
            );
          }
        } catch (err) {
          console.warn("Could not read local solved progress to merge on login", err);
        }
        await refresh();
        // Clean up the fragment so the /me probe won't see it again on next mount.
        window.history.replaceState({}, "", "/");
        navigate("/", { replace: true, state: { user: res.data } });
      } catch (err) {
        console.error("Auth callback failed", err);
        navigate("/", { replace: true });
      }
    })();
  }, [navigate, refresh]);

  return (
    <div className="h-screen flex items-center justify-center bg-[#050505] text-white">
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center gap-3"
      >
        <Loader2 size={22} className="animate-spin text-[#0055FF]" />
        <span className="mono text-[11px] uppercase tracking-widest text-zinc-500">
          Signing you in…
        </span>
      </motion.div>
    </div>
  );
}
