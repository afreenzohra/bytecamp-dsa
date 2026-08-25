import { motion } from "framer-motion";

/**
 * Graph node-and-edge visualizer. Layout coordinates come from the tracer.
 *
 * step: {
 *   kind: "graph",
 *   directed?: false,
 *   nodes: [{id, label, x, y}, ...]         // x/y are grid-positions (~0..6)
 *   edges: [{from, to}, ...]
 *   active?: id                              // currently-visiting node (blue pulse)
 *   visited?: [id, ...]                      // already-fully-processed (green)
 *   frontier?: [id, ...]                     // in-queue / in-stack (amber)
 *   activeEdge?: {from, to}                  // edge being traversed
 *   op?: "enqueue"|"pop"|"visit"|"skip"|"add-edge"|"none"
 *   note: string
 * }
 *
 * wrongIndex highlights a node in red for the bug highlighter (matches node.id).
 */
export function GraphFrame({ step, wrongIndex = null }) {
  if (!step) return null;
  const nodes = step.nodes ?? [];
  const edges = step.edges ?? [];

  if (nodes.length === 0) {
    return (
      <div data-testid="graph-frame" className="flex items-center justify-center py-10 text-zinc-500 mono text-[11px] italic">
        (empty graph)
      </div>
    );
  }

  const CELL = 60;
  const NODE_R = 22;
  const PAD = 32;
  const maxX = Math.max(...nodes.map((n) => n.x ?? 0));
  const maxY = Math.max(...nodes.map((n) => n.y ?? 0));
  const width = maxX * CELL + PAD * 2 + NODE_R * 2;
  const height = maxY * CELL + PAD * 2 + NODE_R * 2;

  const pos = (n) => ({
    x: PAD + NODE_R + (n.x ?? 0) * CELL,
    y: PAD + NODE_R + (n.y ?? 0) * CELL,
  });
  const posOfId = (id) => {
    const n = nodes.find((x) => x.id === id);
    return n ? pos(n) : null;
  };

  const visitedSet = new Set(step.visited ?? []);
  const frontierSet = new Set(step.frontier ?? []);
  const active = step.active ?? null;
  const activeEdge = step.activeEdge ?? null;

  const nodeColor = (n) => {
    if (wrongIndex != null && n.id === wrongIndex) {
      return { stroke: "#EF4444", fill: "rgba(239, 68, 68, 0.25)", text: "#FEE2E2" };
    }
    if (active === n.id) {
      return { stroke: "#0055FF", fill: "rgba(0, 85, 255, 0.3)", text: "#FFFFFF" };
    }
    if (visitedSet.has(n.id)) {
      return { stroke: "#22C55E", fill: "rgba(34, 197, 94, 0.18)", text: "#DCFCE7" };
    }
    if (frontierSet.has(n.id)) {
      return { stroke: "#F59E0B", fill: "rgba(245, 158, 11, 0.18)", text: "#FEF3C7" };
    }
    return { stroke: "#333", fill: "#1A1A1A", text: "#E5E7EB" };
  };

  const edgeIsActive = (e) =>
    activeEdge &&
    ((activeEdge.from === e.from && activeEdge.to === e.to) ||
      (activeEdge.from === e.to && activeEdge.to === e.from));

  return (
    <div data-testid="graph-frame" className="py-3 flex justify-center overflow-x-auto">
      <svg width={width} height={height} style={{ maxWidth: "100%" }}>
        {edges.map((e, i) => {
          const a = posOfId(e.from);
          const b = posOfId(e.to);
          if (!a || !b) return null;
          const activeE = edgeIsActive(e);
          return (
            <line
              key={`e${i}-${e.from}-${e.to}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={activeE ? "#0055FF" : "#333"}
              strokeWidth={activeE ? 2.5 : 1.5}
              strokeDasharray={activeE ? "6 4" : ""}
            />
          );
        })}
        {nodes.map((n) => {
          const { x, y } = pos(n);
          const c = nodeColor(n);
          const isWrong = wrongIndex != null && n.id === wrongIndex;
          const isPulse = active === n.id;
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
                {n.label ?? n.id}
              </text>
            </motion.g>
          );
        })}
      </svg>
    </div>
  );
}
