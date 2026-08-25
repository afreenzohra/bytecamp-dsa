import { motion } from "framer-motion";

/**
 * Array as numbered boxes on a shelf.
 * step: { arr:[...], left?, right?, i?, pointer?, highlight?:[{i,role}], op?, note, kind:"array" }
 * wrongIndex: index to paint red when bug-highlighter freezes here
 */
export function ArrayFrame({ step, wrongIndex = null }) {
  if (!step) return null;
  const arr = step.arr ?? step.data ?? [];
  const highlights = normalizeHighlights(step);

  return (
    <div data-testid="array-frame" className="flex flex-wrap gap-2 justify-center py-3">
      {arr.map((v, i) => {
        const role = highlights[i];
        const isWrong = wrongIndex === i;
        return (
          <motion.div
            key={i}
            layout
            initial={{ opacity: 0, y: 6 }}
            animate={
              isWrong
                ? { opacity: 1, y: 0, x: [-4, 4, -3, 3, 0] }
                : { opacity: 1, y: 0 }
            }
            transition={{ type: "spring", stiffness: 300, damping: 22 }}
            className="flex flex-col items-center"
          >
            <div className="mono text-[9px] text-zinc-500 mb-1">
              {role?.label || i}
            </div>
            <div
              className={`w-11 h-11 flex items-center justify-center mono text-[14px] font-medium border transition-colors ${cellClass(
                role?.role,
                isWrong
              )}`}
            >
              {v}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}

function normalizeHighlights(step) {
  const map = {};
  if (typeof step.left === "number" && step.left >= 0) map[step.left] = { role: "look", label: "left" };
  if (typeof step.right === "number" && step.right >= 0) map[step.right] = { role: "look", label: "right" };
  if (typeof step.i === "number" && step.i >= 0) map[step.i] = { role: "look", label: "i" };
  if (typeof step.j === "number" && step.j >= 0) map[step.j] = { role: "look", label: "j" };
  if (typeof step.pointer === "number" && step.pointer >= 0)
    map[step.pointer] = { role: "look", label: "here" };
  if (Array.isArray(step.highlight)) {
    for (const h of step.highlight) {
      if (typeof h === "number") map[h] = { role: "look", label: undefined };
      else if (h && typeof h.i === "number")
        map[h.i] = { role: h.role || "look", label: h.label };
    }
  }
  return map;
}

function cellClass(role, wrong) {
  if (wrong)
    return "border-red-500 bg-red-500/20 text-red-100";
  switch (role) {
    case "swap":
      return "border-amber-400 bg-amber-500/15 text-amber-100";
    case "found":
      return "border-emerald-400 bg-emerald-500/15 text-emerald-100";
    case "look":
      return "border-[#0055FF] bg-[#0055FF]/15 text-white";
    default:
      return "border-[#333] bg-[#1A1A1A] text-zinc-200";
  }
}
