import { AnimatePresence, motion } from "framer-motion";

/**
 * HashMap as a wall of cubbyholes / mailboxes.
 * step: {
 *   kind: "hashmap",
 *   buckets: [[{k,v}, ...], ...]   // length 10
 *   active: number                  // index of the bucket being read/written, -1 = none
 *   op: "put"|"get"|"hit"|"miss"|"none"
 *   note: string
 * }
 *
 * wrongIndex highlights a bucket in red for the bug highlighter.
 */
export function HashMapFrame({ step, wrongIndex = null }) {
  if (!step) return null;
  const buckets = step.buckets ?? [];
  const active = typeof step.active === "number" ? step.active : -1;
  const op = step.op || "";

  return (
    <div data-testid="hashmap-frame" className="py-3">
      <div className="grid grid-cols-5 gap-2 max-w-lg mx-auto">
        {buckets.map((entries, i) => {
          const isActive = i === active;
          const isWrong = wrongIndex === i;
          const isCollision = entries.length >= 2;
          return (
            <motion.div
              key={i}
              layout
              animate={
                isWrong
                  ? { x: [-3, 3, -2, 2, 0] }
                  : isActive
                  ? { scale: [1, 1.05, 1] }
                  : { scale: 1 }
              }
              transition={{ duration: 0.35 }}
              className={`relative border-2 rounded-md p-1.5 min-h-[68px] ${
                isWrong
                  ? "border-red-500 bg-red-500/15"
                  : isActive
                  ? "border-[#0055FF] bg-[#0055FF]/10"
                  : "border-[#333] bg-[#141414]"
              }`}
            >
              <div className="mono text-[9px] text-zinc-500 mb-1 flex items-center justify-between">
                <span>#{i}</span>
                {isCollision && (
                  <span
                    className="text-[8px] uppercase text-amber-400"
                    title="Multiple keys share this bucket"
                  >
                    ⚠ chain
                  </span>
                )}
              </div>
              <div className="flex flex-col gap-1">
                <AnimatePresence initial={false}>
                  {entries.length === 0 ? (
                    <div className="mono text-[10px] text-zinc-700 italic text-center py-1">
                      empty
                    </div>
                  ) : (
                    entries.map((e, ei) => (
                      <motion.div
                        key={`${i}-${e.k}`}
                        initial={{ opacity: 0, y: -6, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ type: "spring", stiffness: 320, damping: 22 }}
                        className={`mono text-[10px] px-1.5 py-0.5 rounded-sm border ${
                          isWrong
                            ? "border-red-400 bg-red-500/20 text-red-100"
                            : ei === entries.length - 1 && isActive
                            ? "border-[#0055FF] bg-[#0055FF]/20 text-white"
                            : "border-[#2a2a2a] bg-[#1a1a1a] text-zinc-200"
                        }`}
                        style={{ textOverflow: "ellipsis", overflow: "hidden" }}
                        title={`${e.k} → ${e.v}`}
                      >
                        <span className="text-amber-300">{formatKey(e.k)}</span>
                        <span className="text-zinc-500 mx-0.5">→</span>
                        <span>{e.v}</span>
                      </motion.div>
                    ))
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          );
        })}
      </div>
      {op && op !== "none" && (
        <div className="text-center mt-2">
          <span className="mono text-[9px] uppercase tracking-widest text-[#0055FF]/80">
            {op}
          </span>
        </div>
      )}
    </div>
  );
}

function formatKey(k) {
  if (typeof k === "string" && k.length === 1) return `'${k}'`;
  return String(k);
}
