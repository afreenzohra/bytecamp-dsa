import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

/**
 * MascotCelebration — cyber-penguin buddy that reacts to run results.
 *
 * Props:
 * - trigger: unique key (e.g. `${programId}-${timestamp}-${state}`). Any NEW
 *   value re-fires the animation. Same value is a no-op.
 * - state:  "solved" | "pass" | "wrong" | "error"   (defaults to "pass")
 * - duration: ms before auto-dismiss (default 3200)
 *
 * Behavior contract:
 * - Click penguin to dismiss immediately.
 * - Positioned bottom-right, non-blocking, above toasts.
 * - Different animation + colour + label per state. Same image, expressive motion.
 */
const STATES = {
  solved: {
    label: "SOLVED!",
    accent: "#22C55E", // green
    shadow: "0 12px 40px -8px rgba(34, 197, 94, 0.55)",
    caption: "Nice work — first time!",
    // Big celebratory bounce with a happy tilt-wiggle
    animate: {
      y: [0, -18, 0, -10, 0],
      rotate: [0, -8, 8, -4, 0],
      scale: [1, 1.08, 1, 1.04, 1],
    },
    transition: { duration: 1.6, repeat: 1, ease: "easeInOut" },
    sparkle: true,
  },
  pass: {
    label: "PASS",
    accent: "#0055FF", // brand blue
    shadow: "0 12px 40px -8px rgba(0, 85, 255, 0.45)",
    caption: "Tests pass — keep going.",
    // Gentle proud nod
    animate: { y: [0, -8, 0], rotate: [0, -2, 2, 0] },
    transition: { duration: 1.2, repeat: 1, ease: "easeInOut" },
    sparkle: false,
  },
  wrong: {
    label: "WRONG ANSWER",
    accent: "#EF4444", // red
    shadow: "0 12px 40px -8px rgba(239, 68, 68, 0.55)",
    caption: "Output didn't match. Try again.",
    // Disapproving head-shake
    animate: { x: [0, -8, 8, -6, 6, -3, 3, 0] },
    transition: { duration: 0.9, repeat: 1, ease: "easeInOut" },
    sparkle: false,
  },
  error: {
    label: "ERROR",
    accent: "#F59E0B", // amber
    shadow: "0 12px 40px -8px rgba(245, 158, 11, 0.55)",
    caption: "Compiler is confused. Check the errors tab.",
    // Dizzy wobble
    animate: {
      rotate: [0, -14, 14, -10, 10, -5, 5, 0],
      y: [0, -4, -2, -4, -2, 0],
    },
    transition: { duration: 1.1, repeat: 1, ease: "easeInOut" },
    sparkle: false,
  },
};

export function MascotCelebration({ trigger, state = "pass", hint = null, duration = 3600 }) {
  const [visible, setVisible] = useState(false);
  const [lastTrigger, setLastTrigger] = useState(null);
  const cfg = STATES[state] || STATES.pass;
  const caption = hint || cfg.caption;

  useEffect(() => {
    if (!trigger || trigger === lastTrigger) return;
    setLastTrigger(trigger);
    setVisible(true);
    const t = setTimeout(() => setVisible(false), duration);
    return () => clearTimeout(t);
  }, [trigger, duration, lastTrigger]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          key={trigger}
          onClick={() => setVisible(false)}
          initial={{ opacity: 0, y: 24, scale: 0.85 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.9 }}
          transition={{ type: "spring", stiffness: 320, damping: 24 }}
          className="fixed bottom-6 right-6 z-50 flex flex-col items-center gap-2 p-3 pb-2 rounded-md cursor-pointer"
          style={{
            border: `2px solid ${cfg.accent}66`,
            background: "var(--bg-elevated, #0A0A0A)",
            boxShadow: cfg.shadow,
            backdropFilter: "blur(6px)",
          }}
          title="Click to dismiss"
          data-testid="mascot-celebration"
          data-mascot-state={state}
          aria-label={`Mascot: ${cfg.label}`}
          whileHover={{ scale: 1.04 }}
        >
          {/* Sparkle burst overlay — only for the fresh-solve moment */}
          {cfg.sparkle && (
            <div className="absolute inset-0 pointer-events-none overflow-visible">
              {[0, 1, 2, 3, 4, 5].map((i) => {
                const angle = (i / 6) * Math.PI * 2;
                const dx = Math.cos(angle) * 60;
                const dy = Math.sin(angle) * 60;
                return (
                  <motion.span
                    key={i}
                    initial={{ opacity: 0, x: 0, y: 0, scale: 0.4 }}
                    animate={{
                      opacity: [0, 1, 0],
                      x: dx,
                      y: dy,
                      scale: [0.4, 1.1, 0.5],
                    }}
                    transition={{
                      duration: 1.2,
                      delay: 0.15 + i * 0.04,
                      repeat: 1,
                      ease: "easeOut",
                    }}
                    className="absolute left-1/2 top-1/2 w-1.5 h-1.5 rounded-full"
                    style={{ background: cfg.accent, boxShadow: `0 0 8px ${cfg.accent}` }}
                  />
                );
              })}
            </div>
          )}

          <motion.div
            animate={cfg.animate}
            transition={cfg.transition}
            style={{ width: 96, height: 96 }}
            className="relative"
          >
            <img
              src="/mascot-penguin.png"
              alt=""
              draggable={false}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "contain",
                filter: `drop-shadow(0 6px 12px ${cfg.accent}66)`,
                userSelect: "none",
              }}
            />
          </motion.div>

          <div className="flex flex-col items-center gap-1 relative">
            <span
              className="mono text-[10px] uppercase tracking-widest font-bold"
              style={{ color: cfg.accent }}
            >
              {cfg.label}
            </span>
            {/* Speech bubble */}
            <motion.div
              initial={{ opacity: 0, y: -4, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: 0.35, type: "spring", stiffness: 380, damping: 24 }}
              className="relative max-w-[180px] px-2.5 py-1.5 rounded-md"
              style={{
                background: "var(--bg-surface, #111111)",
                border: `1px solid ${cfg.accent}55`,
              }}
            >
              <span
                className="block text-[10.5px] leading-snug text-center"
                style={{ color: "var(--text-primary, #E5E5E5)" }}
                data-testid="mascot-hint"
              >
                {caption}
              </span>
            </motion.div>
          </div>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
