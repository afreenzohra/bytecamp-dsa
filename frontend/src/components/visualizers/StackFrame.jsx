import { AnimatePresence, motion } from "framer-motion";

/**
 * Stack as a vertical pile of plates. Top plate = last element.
 * step: { stack:[...], op?:"push"|"pop", value?, note, kind:"stack" }
 */
export function StackFrame({ step, wrongIndex = null }) {
  if (!step) return null;
  const items = (step.stack ?? step.data ?? []).slice();
  // Render top at the top of the pile → reverse for display so index 0 is bottom.
  const displayItems = items.map((v, i) => ({ v, i })).reverse();
  const topIdx = items.length - 1;

  return (
    <div data-testid="stack-frame" className="flex flex-col items-center py-2 min-h-[180px] justify-end">
      <div className="flex flex-col-reverse gap-1.5 items-center relative">
        {items.length === 0 ? (
          <div className="text-[11px] text-zinc-600 italic mono">(empty stack)</div>
        ) : (
          <AnimatePresence initial={false}>
            {displayItems.map(({ v, i }) => {
              const isTop = i === topIdx;
              const isWrong = wrongIndex === i;
              const label = isTop ? "top" : "";
              return (
                <motion.div
                  key={`plate-${i}-${v}`}
                  layout
                  initial={{ opacity: 0, y: -18, scale: 0.9 }}
                  animate={
                    isWrong
                      ? { opacity: 1, y: 0, scale: 1, x: [-4, 4, -3, 3, 0] }
                      : { opacity: 1, y: 0, scale: 1 }
                  }
                  exit={{ opacity: 0, y: -24, x: 40, scale: 0.85 }}
                  transition={{ type: "spring", stiffness: 320, damping: 22 }}
                  className="flex items-center gap-2"
                >
                  {label && (
                    <span className="mono text-[9px] text-[#0055FF] uppercase tracking-wider w-10 text-right">
                      ← {label}
                    </span>
                  )}
                  {!label && <span className="w-10" />}
                  <div
                    className={`w-24 h-9 flex items-center justify-center mono text-[14px] font-medium border-2 rounded-full ${
                      isWrong
                        ? "border-red-500 bg-red-500/25 text-red-100"
                        : isTop
                        ? "border-[#0055FF] bg-[#0055FF]/15 text-white"
                        : "border-[#333] bg-[#1A1A1A] text-zinc-200"
                    }`}
                  >
                    {v}
                  </div>
                  <span className="w-10" />
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
        {/* base */}
        <div className="h-1 w-32 bg-[#333] rounded-full mt-1" />
      </div>
    </div>
  );
}
