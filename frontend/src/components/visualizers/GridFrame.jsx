import { motion } from "framer-motion";

/**
 * GridFrame — 1-D or 2-D grid/table visualizer for Dynamic Programming.
 *
 * step: {
 *   kind: "grid",
 *   rows: [[cell, cell, ...], ...]           // 2-D array of numbers OR strings.
 *                                              // 1-D memo tables should still pass a single row.
 *   rowLabels?: [str],  colLabels?: [str],   // optional axis labels
 *   active?: [row, col],                      // currently-computing cell (blue pulse)
 *   filled?: [[row, col], ...],               // already-computed cells (dim)
 *   compares?: [[row, col], ...],             // cells being read for THIS decision (amber)
 *   chosen?: [row, col],                       // cell whose value we just wrote (green)
 *   op?: "read"|"write"|"lookup-hit"|"lookup-miss"|"none"
 *   note: string
 * }
 *
 * wrongIndex highlights a cell red for the bug highlighter (accepts a
 * `[row, col]` tuple OR a flat scalar index if the grid is 1-D).
 */
export function GridFrame({ step, wrongIndex = null }) {
  if (!step) return null;
  const rows = step.rows ?? [];
  if (rows.length === 0) {
    return (
      <div data-testid="grid-frame" className="flex items-center justify-center py-10 text-zinc-500 mono text-[11px] italic">
        (empty grid)
      </div>
    );
  }
  const nCols = Math.max(...rows.map((r) => r.length));
  const rowLabels = step.rowLabels ?? [];
  const colLabels = step.colLabels ?? [];
  const activeSet = step.active ? `${step.active[0]}-${step.active[1]}` : null;
  const chosenSet = step.chosen ? `${step.chosen[0]}-${step.chosen[1]}` : null;
  const filledSet = new Set((step.filled ?? []).map(([r, c]) => `${r}-${c}`));
  const compareSet = new Set((step.compares ?? []).map(([r, c]) => `${r}-${c}`));

  // Normalize wrongIndex to `${r}-${c}`
  let wrongKey = null;
  if (wrongIndex != null) {
    if (Array.isArray(wrongIndex)) wrongKey = `${wrongIndex[0]}-${wrongIndex[1]}`;
    else wrongKey = `0-${wrongIndex}`;
  }

  const cellStyle = (r, c, v) => {
    const key = `${r}-${c}`;
    if (wrongKey === key) return "border-red-500 bg-red-500/20 text-red-100";
    if (chosenSet === key) return "border-[#22C55E] bg-[#22C55E]/20 text-emerald-100";
    if (activeSet === key) return "border-[#0055FF] bg-[#0055FF]/25 text-white";
    if (compareSet.has(key)) return "border-[#F59E0B] bg-[#F59E0B]/15 text-amber-100";
    if (filledSet.has(key)) return "border-[#4B5563] bg-[#1A1A1A] text-zinc-300";
    if (v === null || v === undefined || v === "" || v === "-") {
      return "border-[#222] bg-[#0D0D0D] text-zinc-600";
    }
    return "border-[#333] bg-[#1A1A1A] text-zinc-200";
  };

  return (
    <div data-testid="grid-frame" className="py-2 overflow-x-auto">
      <table className="border-collapse mx-auto">
        <tbody>
          {colLabels.length > 0 && (
            <tr>
              {rowLabels.length > 0 && <td className="w-8 h-8" />}
              {Array.from({ length: nCols }).map((_, c) => (
                <td
                  key={`ch-${c}`}
                  className="mono text-[10px] text-zinc-500 text-center px-1 pb-1"
                >
                  {colLabels[c] ?? c}
                </td>
              ))}
            </tr>
          )}
          {rows.map((row, r) => (
            <tr key={`r-${r}`}>
              {rowLabels.length > 0 && (
                <td className="mono text-[10px] text-zinc-500 text-right pr-2">
                  {rowLabels[r] ?? r}
                </td>
              )}
              {row.map((v, c) => {
                const key = `${r}-${c}`;
                const cls = cellStyle(r, c, v);
                const isPulse = activeSet === key || chosenSet === key;
                return (
                  <td key={key} className="p-0.5">
                    <motion.div
                      initial={{ opacity: 0.6, scale: 0.9 }}
                      animate={
                        wrongKey === key
                          ? { opacity: 1, scale: 1, x: [-2, 2, -2, 2, 0] }
                          : isPulse
                          ? { opacity: 1, scale: [1, 1.1, 1] }
                          : { opacity: 1, scale: 1 }
                      }
                      transition={{ duration: 0.35 }}
                      className={`mono text-[11px] w-9 h-9 flex items-center justify-center border-2 ${cls}`}
                    >
                      {v === null || v === undefined || v === "" ? "·" : String(v)}
                    </motion.div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
