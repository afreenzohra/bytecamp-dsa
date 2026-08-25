import { motion } from "framer-motion";
import { ArrowDown } from "lucide-react";

/**
 * String as a row of Scrabble tiles with a finger/marker over the current index.
 * step: { chars:"hello", pointer?, left?, right?, highlight?, note, kind:"string" }
 */
export function StringFrame({ step, wrongIndex = null }) {
  if (!step) return null;
  const chars = (step.chars ?? step.data ?? "").toString().split("");
  const highlights = {};
  if (typeof step.left === "number" && step.left >= 0)
    highlights[step.left] = { role: "look", label: "L" };
  if (typeof step.right === "number" && step.right >= 0)
    highlights[step.right] = { role: "look", label: "R" };
  if (typeof step.pointer === "number" && step.pointer >= 0)
    highlights[step.pointer] = { role: "look", label: "" };
  if (typeof step.i === "number" && step.i >= 0)
    highlights[step.i] = highlights[step.i] || { role: "look", label: "i" };
  if (Array.isArray(step.highlight)) {
    for (const h of step.highlight) {
      if (typeof h === "number") highlights[h] = highlights[h] || { role: "look" };
      else if (h?.i != null) highlights[h.i] = { role: h.role || "look", label: h.label };
    }
  }

  return (
    <div data-testid="string-frame" className="flex flex-wrap gap-1.5 justify-center py-3">
      {chars.map((c, i) => {
        const role = highlights[i];
        const isWrong = wrongIndex === i;
        const showFinger = role && role.role === "look";
        return (
          <div key={i} className="flex flex-col items-center">
            <div className="h-4 flex items-center">
              {showFinger ? (
                <motion.div
                  layoutId="string-pointer"
                  transition={{ type: "spring", stiffness: 300, damping: 24 }}
                  className="text-[#0055FF]"
                >
                  <ArrowDown size={14} strokeWidth={2.5} />
                </motion.div>
              ) : (
                <span className="h-3.5 w-3.5" />
              )}
            </div>
            <motion.div
              layout
              initial={{ opacity: 0, y: 4 }}
              animate={
                isWrong
                  ? { opacity: 1, y: 0, x: [-4, 4, -3, 3, 0] }
                  : { opacity: 1, y: 0 }
              }
              transition={{ type: "spring", stiffness: 300, damping: 22 }}
              className={`w-9 h-11 flex items-center justify-center mono text-[16px] font-semibold border-2 rounded-sm ${
                isWrong
                  ? "border-red-500 bg-red-500/25 text-red-100"
                  : role
                  ? "border-[#0055FF] bg-[#0055FF]/20 text-white"
                  : "border-amber-600/50 bg-amber-500/10 text-amber-100"
              }`}
              style={{
                boxShadow: isWrong
                  ? "0 2px 0 rgba(220, 38, 38, 0.4)"
                  : "0 2px 0 rgba(180, 130, 40, 0.35)",
              }}
            >
              {c === " " ? "␣" : c}
            </motion.div>
            <div className="mono text-[9px] text-zinc-500 mt-1">{i}</div>
          </div>
        );
      })}
    </div>
  );
}
