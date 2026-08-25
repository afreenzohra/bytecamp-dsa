import { motion } from "framer-motion";

/**
 * Binary Search Tree diagram — downward-growing.
 *
 * step: {
 *   kind: "tree",
 *   nodes: [{id, val, depth, col}, ...]   // col is horizontal slot (can be negative)
 *   edges: [{from, to}, ...]
 *   active?: id                             // currently-visiting node (blue pulse)
 *   visited?: [id, ...]                     // greyed-out already-visited nodes
 *   inserted?: id                            // freshly inserted (green pulse)
 *   found?: id                               // search hit (green pulse + halo)
 *   comparingWith?: id                       // node the incoming value is being compared against
 *   op?: "insert"|"search"|"traverse"|"cmp"|"hit"|"miss"|"none"
 *   note: string
 * }
 *
 * wrongIndex highlights a node in red for the bug highlighter (matches node.id).
 */
export function TreeFrame({ step, wrongIndex = null }) {
  if (!step) return null;
  const nodes = step.nodes ?? [];
  const edges = step.edges ?? [];

  if (nodes.length === 0) {
    return (
      <div data-testid="tree-frame" className="flex items-center justify-center py-10 text-zinc-500 mono text-[11px] italic">
        (empty tree)
      </div>
    );
  }

  // Compute canvas from cols and depth. Col spacing = 60, depth spacing = 66.
  // Node radius = 20 (diameter 40). Padding = 24 each side.
  const minCol = Math.min(...nodes.map((n) => n.col ?? 0));
  const maxCol = Math.max(...nodes.map((n) => n.col ?? 0));
  const maxDepth = Math.max(...nodes.map((n) => n.depth ?? 0));
  const COL_W = 44;
  const ROW_H = 62;
  const NODE_R = 20;
  const PAD = 30;
  const width = (maxCol - minCol) * COL_W + PAD * 2 + NODE_R * 2;
  const height = maxDepth * ROW_H + PAD * 2 + NODE_R * 2;

  const posOf = (n) => ({
    x: PAD + NODE_R + (n.col - minCol) * COL_W,
    y: PAD + NODE_R + (n.depth ?? 0) * ROW_H,
  });
  const posOfId = (id) => {
    const n = nodes.find((x) => x.id === id);
    return n ? posOf(n) : null;
  };

  const visitedSet = new Set(step.visited ?? []);
  const active = step.active ?? null;
  const inserted = step.inserted ?? null;
  const found = step.found ?? null;
  const comparingWith = step.comparingWith ?? null;

  const nodeColor = (n) => {
    if (wrongIndex != null && n.id === wrongIndex) {
      return { stroke: "#EF4444", fill: "rgba(239, 68, 68, 0.2)", text: "#FEE2E2" };
    }
    if (found === n.id) {
      return { stroke: "#22C55E", fill: "rgba(34, 197, 94, 0.25)", text: "#DCFCE7" };
    }
    if (inserted === n.id) {
      return { stroke: "#22C55E", fill: "rgba(34, 197, 94, 0.2)", text: "#DCFCE7" };
    }
    if (active === n.id) {
      return { stroke: "#0055FF", fill: "rgba(0, 85, 255, 0.25)", text: "#FFFFFF" };
    }
    if (comparingWith === n.id) {
      return { stroke: "#F59E0B", fill: "rgba(245, 158, 11, 0.2)", text: "#FEF3C7" };
    }
    if (visitedSet.has(n.id)) {
      return { stroke: "#4B5563", fill: "rgba(75, 85, 99, 0.15)", text: "#9CA3AF" };
    }
    return { stroke: "#333", fill: "#1A1A1A", text: "#E5E7EB" };
  };

  return (
    <div data-testid="tree-frame" className="py-3 flex justify-center overflow-x-auto">
      <svg width={width} height={height} style={{ maxWidth: "100%" }}>
        {/* Edges first so nodes render on top */}
        {edges.map((e, i) => {
          const a = posOfId(e.from);
          const b = posOfId(e.to);
          if (!a || !b) return null;
          return (
            <line
              key={`e${i}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke="#333"
              strokeWidth={1.5}
            />
          );
        })}
        {nodes.map((n) => {
          const { x, y } = posOf(n);
          const c = nodeColor(n);
          const isWrong = wrongIndex != null && n.id === wrongIndex;
          const isPulse = active === n.id || inserted === n.id || found === n.id;
          return (
            <motion.g
              key={n.id}
              initial={{ opacity: 0, scale: 0.6 }}
              animate={
                isWrong
                  ? { opacity: 1, scale: 1, x: [-3, 3, -2, 2, 0] }
                  : isPulse
                  ? { opacity: 1, scale: [1, 1.12, 1] }
                  : { opacity: 1, scale: 1 }
              }
              transition={{ type: "spring", stiffness: 300, damping: 22, duration: 0.4 }}
            >
              <circle
                cx={x}
                cy={y}
                r={NODE_R}
                fill={c.fill}
                stroke={c.stroke}
                strokeWidth={2}
              />
              <text
                x={x}
                y={y + 4}
                textAnchor="middle"
                fill={c.text}
                fontSize="12"
                fontFamily="JetBrains Mono, monospace"
                fontWeight={600}
              >
                {n.val}
              </text>
            </motion.g>
          );
        })}
      </svg>
    </div>
  );
}
