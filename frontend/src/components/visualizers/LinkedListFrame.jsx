import { motion } from "framer-motion";

/**
 * LinkedListFrame — horizontal chain of value boxes with →-arrows and a HEAD tag.
 *
 * step: {
 *   kind: "linked-list",
 *   nodes: [{id, val}, ...]                  // ordered head → tail
 *   headId?: id                              // which node is HEAD (usually nodes[0])
 *   active?: id                              // currently-visiting node (blue pulse)
 *   visited?: [id, ...]                       // grey-out already visited
 *   inserted?: id                             // newly added (green)
 *   removed?: id                              // node about to be unlinked (red flash)
 *   reversedLink?: {from, to}                 // reversed edge to render as blue-dashed
 *   op?: "traverse"|"insert"|"remove"|"reverse"|"none"
 *   note: string
 * }
 *
 * wrongIndex highlights a node in red for the bug highlighter (matches node.id).
 */
export function LinkedListFrame({ step, wrongIndex = null }) {
  if (!step) return null;
  const nodes = step.nodes ?? [];
  if (nodes.length === 0) {
    return (
      <div data-testid="linked-list-frame" className="flex items-center justify-center py-10 text-zinc-500 mono text-[11px] italic">
        (empty list)
      </div>
    );
  }
  const visitedSet = new Set(step.visited ?? []);
  const active = step.active ?? null;
  const inserted = step.inserted ?? null;
  const removed = step.removed ?? null;
  const headId = step.headId ?? nodes[0]?.id;

  const cellStyle = (n) => {
    if (wrongIndex != null && n.id === wrongIndex) return "border-red-500 bg-red-500/20 text-red-100";
    if (removed === n.id) return "border-red-500 bg-red-500/15 text-red-200 line-through";
    if (inserted === n.id) return "border-[#22C55E] bg-[#22C55E]/20 text-emerald-100";
    if (active === n.id) return "border-[#0055FF] bg-[#0055FF]/25 text-white";
    if (visitedSet.has(n.id)) return "border-[#4B5563] bg-[#1A1A1A] text-zinc-500";
    return "border-[#333] bg-[#1A1A1A] text-zinc-200";
  };

  return (
    <div data-testid="linked-list-frame" className="py-3 overflow-x-auto">
      <div className="flex items-center gap-2 justify-center min-w-max">
        <div className="flex flex-col items-center mr-1">
          <span className="mono text-[8px] uppercase tracking-widest text-[#0055FF]">head</span>
          <span className="mono text-[14px] text-zinc-500">→</span>
        </div>
        {nodes.map((n, i) => {
          const isPulse = active === n.id || inserted === n.id;
          const isReversedArrow = step.reversedLink &&
            step.reversedLink.from === n.id &&
            i + 1 < nodes.length &&
            step.reversedLink.to === nodes[i + 1]?.id;
          const isHead = n.id === headId;
          return (
            <div key={n.id} className="flex items-center gap-1">
              <motion.div
                initial={{ opacity: 0, scale: 0.85 }}
                animate={
                  wrongIndex === n.id
                    ? { opacity: 1, scale: 1, x: [-2, 2, -2, 2, 0] }
                    : isPulse
                    ? { opacity: 1, scale: [1, 1.12, 1] }
                    : { opacity: 1, scale: 1 }
                }
                transition={{ duration: 0.35 }}
                className={`relative mono text-[12px] w-11 h-9 flex items-center justify-center border-2 ${cellStyle(n)}`}
              >
                {n.val}
                {isHead && (
                  <span className="absolute -top-3.5 mono text-[8px] uppercase tracking-widest text-[#0055FF]">
                    ★
                  </span>
                )}
              </motion.div>
              {i < nodes.length - 1 && (
                <span
                  className={`mono text-[16px] ${
                    isReversedArrow ? "text-[#0055FF]" : "text-zinc-600"
                  }`}
                >
                  {isReversedArrow ? "←" : "→"}
                </span>
              )}
            </div>
          );
        })}
        <span className="mono text-[10px] text-zinc-600 ml-1">null</span>
      </div>
    </div>
  );
}
