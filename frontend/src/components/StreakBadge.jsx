import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Flame } from "lucide-react";
import { readStreak, STREAK_EVENT, isStreakCold } from "@/lib/streak";

/**
 * StreakBadge — small permanent flame chip pinned to the bottom-right corner,
 * just above the penguin mascot. Shows the current daily solve-streak.
 *
 * Reads streak from localStorage and listens for `STREAK_EVENT` so it refreshes
 * the moment a fresh solve bumps it.
 */
export function StreakBadge() {
  const [streak, setStreak] = useState(readStreak);
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    const onChange = (e) => {
      const next = e.detail || readStreak();
      setStreak(next);
      // Flash briefly when the streak actually grows.
      setPulse(true);
      const t = setTimeout(() => setPulse(false), 1400);
      return () => clearTimeout(t);
    };
    window.addEventListener(STREAK_EVENT, onChange);
    return () => window.removeEventListener(STREAK_EVENT, onChange);
  }, []);

  // Don't render before the very first solve — nothing to celebrate yet.
  if (!streak || streak.count === 0) return null;
  const cold = isStreakCold();

  return (
    <div
      className="fixed z-40 select-none pointer-events-none"
      style={{ right: 30, bottom: 116 }}
      data-testid="streak-badge"
      data-streak-count={streak.count}
      data-streak-cold={cold ? "1" : "0"}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.7, y: 4 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 320, damping: 24 }}
        className="flex items-center gap-1 px-2 py-1 rounded-full mono text-[11px] font-semibold"
        style={{
          background: "var(--bg-elevated, #0A0A0A)",
          border: `1.5px solid ${cold ? "#4B5563" : "#F97316"}`,
          color: cold ? "#9CA3AF" : "#FED7AA",
          boxShadow: cold ? "none" : "0 4px 14px -4px rgba(249, 115, 22, 0.55)",
        }}
      >
        <AnimatePresence mode="wait">
          <motion.span
            key={pulse ? "pulse" : "idle"}
            initial={{ scale: 0.85, rotate: -12 }}
            animate={
              pulse
                ? { scale: [1, 1.35, 1.1, 1.25, 1], rotate: [0, -8, 8, -4, 0] }
                : { scale: 1, rotate: 0 }
            }
            transition={{ duration: pulse ? 1.1 : 0.25 }}
            style={{ display: "inline-flex" }}
          >
            <Flame
              size={13}
              strokeWidth={2.5}
              color={cold ? "#9CA3AF" : "#F97316"}
              fill={cold ? "transparent" : "#F97316"}
            />
          </motion.span>
        </AnimatePresence>
        <span>{streak.count}</span>
        <span className="text-[9px] uppercase tracking-widest opacity-70">
          {streak.count === 1 ? "day" : "days"}
        </span>
      </motion.div>
    </div>
  );
}
