import { AnimatePresence, motion } from "framer-motion";

/**
 * Queue as a horizontal line at a counter.
 * step: { queue:[...], op?:"enqueue"|"dequeue", value?, note, kind:"queue" }
 * Front is index 0 (left side).
 */
export function QueueFrame({ step, wrongIndex = null }) {
  if (!step) return null;
  const items = step.queue ?? step.data ?? [];
  return (
    <div data-testid="queue-frame" className="py-3">
      <div className="flex items-center gap-1 justify-center overflow-x-auto">
        <div className="text-[9px] text-zinc-500 mono uppercase tracking-wider w-16 text-right pr-2">
          front →
        </div>
        <div className="flex gap-2 items-center min-h-[64px]">
          {items.length === 0 ? (
            <div className="text-[11px] text-zinc-600 italic mono">(empty queue)</div>
          ) : (
            <AnimatePresence initial={false}>
              {items.map((v, i) => {
                const isWrong = wrongIndex === i;
                return (
                  <motion.div
                    key={`q-${i}-${v}`}
                    layout
                    initial={{ opacity: 0, x: 30, scale: 0.9 }}
                    animate={
                      isWrong
                        ? { opacity: 1, x: 0, scale: 1, y: [-3, 3, -2, 2, 0] }
                        : { opacity: 1, x: 0, scale: 1 }
                    }
                    exit={{ opacity: 0, x: -40, scale: 0.85 }}
                    transition={{ type: "spring", stiffness: 320, damping: 22 }}
                    className="flex flex-col items-center"
                  >
                    <div
                      className={`w-11 h-11 flex items-center justify-center mono text-[14px] font-medium border-2 rounded-md ${
                        isWrong
                          ? "border-red-500 bg-red-500/25 text-red-100"
                          : i === 0
                          ? "border-emerald-400 bg-emerald-500/15 text-white"
                          : i === items.length - 1
                          ? "border-[#0055FF] bg-[#0055FF]/15 text-white"
                          : "border-[#333] bg-[#1A1A1A] text-zinc-200"
                      }`}
                    >
                      {v}
                    </div>
                    <div className="mono text-[8px] text-zinc-500 mt-0.5">
                      {i === 0 ? "next out" : i === items.length - 1 ? "just in" : ""}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </div>
        <div className="text-[9px] text-zinc-500 mono uppercase tracking-wider w-16 pl-2">
          ← back
        </div>
      </div>
    </div>
  );
}
