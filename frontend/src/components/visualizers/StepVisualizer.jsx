import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  RotateCcw,
  Check,
  AlertTriangle,
} from "lucide-react";
import { ArrayFrame } from "./ArrayFrame";
import { StringFrame } from "./StringFrame";
import { StackFrame } from "./StackFrame";
import { QueueFrame } from "./QueueFrame";
import { HashMapFrame } from "./HashMapFrame";
import { TreeFrame } from "./TreeFrame";
import { GraphFrame } from "./GraphFrame";
import { GridFrame } from "./GridFrame";
import { LinkedListFrame } from "./LinkedListFrame";

const FRAMES = {
  "array-boxes": ArrayFrame,
  "string-tiles": StringFrame,
  "stack-plates": StackFrame,
  "queue-line": QueueFrame,
  "hash-cubbies": HashMapFrame,
  "tree-diagram": TreeFrame,
  "graph-nodes": GraphFrame,
  "grid-table": GridFrame,
  "linked-list-chain": LinkedListFrame,
};

/**
 * StepVisualizer — reusable engine.
 *
 * Props:
 *   type: one of FRAMES keys (falls back to array-boxes)
 *   steps: array of TRACE objects
 *   solutionSteps?: reference steps for bug highlighter comparison
 *   divergence?: {
 *     at: number,             // index in `steps` where user diverges
 *     wrongCell?: number,     // cell index to paint red
 *     userValue?: any,
 *     expectedValue?: any,
 *     message?: string        // plain-english caption
 *   } | null
 */
export function StepVisualizer({ type, steps, divergence = null, allMatched = false }) {
  const [idx, setIdx] = useState(0);
  const [auto, setAuto] = useState(false);

  useEffect(() => {
    setIdx(0);
    setAuto(false);
  }, [steps]);

  // Freeze on divergence step when bug highlighter fires.
  useEffect(() => {
    if (divergence && typeof divergence.at === "number") {
      setIdx(Math.min(divergence.at, (steps?.length ?? 1) - 1));
      setAuto(false);
    }
  }, [divergence, steps]);

  useEffect(() => {
    if (!auto || !steps || steps.length === 0) return;
    const t = setInterval(() => {
      setIdx((i) => {
        if (i >= steps.length - 1) {
          setAuto(false);
          return i;
        }
        return i + 1;
      });
    }, 900);
    return () => clearInterval(t);
  }, [auto, steps]);

  if (!steps || steps.length === 0) return null;
  const step = steps[idx] || steps[0];
  const Frame = FRAMES[type] || ArrayFrame;
  const atDivergence =
    divergence && typeof divergence.at === "number" && idx === divergence.at;
  const wrongCell = atDivergence ? divergence.wrongCell ?? null : null;

  return (
    <div
      className="border border-[#262626] bg-[#0F0F0F] p-4"
      data-testid="step-visualizer"
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="mono text-[10px] uppercase tracking-widest text-[#0055FF]">
            Visualizer · step {idx + 1} of {steps.length}
          </div>
          {allMatched && (
            <motion.span
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              className="inline-flex items-center gap-1 text-[9px] uppercase tracking-wider text-emerald-400 mono"
              data-testid="viz-all-matched"
            >
              <Check size={11} strokeWidth={3} /> matches reference
            </motion.span>
          )}
          {atDivergence && (
            <motion.span
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              className="inline-flex items-center gap-1 text-[9px] uppercase tracking-wider text-red-400 mono"
              data-testid="viz-divergence-flag"
            >
              <AlertTriangle size={11} strokeWidth={2.5} /> first wrong step
            </motion.span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              setIdx(0);
              setAuto(false);
            }}
            data-testid="viz-reset"
            className="h-7 w-7 flex items-center justify-center border border-[#333] text-zinc-300 hover:border-[#0055FF] hover:text-white"
            title="Restart"
          >
            <RotateCcw size={12} />
          </button>
          <button
            onClick={() => setIdx((i) => Math.max(0, i - 1))}
            data-testid="viz-prev"
            className="h-7 w-7 flex items-center justify-center border border-[#333] text-zinc-300 hover:border-[#0055FF] hover:text-white disabled:opacity-40"
            disabled={idx === 0}
          >
            <ChevronLeft size={13} />
          </button>
          <button
            onClick={() => setAuto((a) => !a)}
            data-testid="viz-auto"
            className="h-7 w-7 flex items-center justify-center border border-[#333] text-zinc-300 hover:border-[#0055FF] hover:text-white"
            title={auto ? "Pause" : "Auto-play"}
          >
            {auto ? <Pause size={12} /> : <Play size={12} />}
          </button>
          <button
            onClick={() => setIdx((i) => Math.min(steps.length - 1, i + 1))}
            data-testid="viz-next"
            className="h-7 w-7 flex items-center justify-center border border-[#333] text-zinc-300 hover:border-[#0055FF] hover:text-white disabled:opacity-40"
            disabled={idx === steps.length - 1}
          >
            <ChevronRight size={13} />
          </button>
        </div>
      </div>

      <Frame step={step} wrongIndex={wrongCell} />

      <AnimatePresence mode="wait">
        <motion.div
          key={`caption-${idx}-${atDivergence ? "wrong" : "ok"}`}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="mt-3 text-center"
          data-testid="viz-caption"
        >
          {atDivergence ? (
            <div className="inline-block max-w-2xl border border-red-500/50 bg-red-500/10 px-3 py-2 text-[12px] text-red-100 leading-relaxed">
              <span className="block text-[9px] uppercase tracking-widest text-red-300 mb-1">
                Uh-oh — this is where it goes wrong
              </span>
              {divergence.message ||
                `At this step, this box should hold ${JSON.stringify(
                  divergence.expectedValue
                )} — your code puts ${JSON.stringify(
                  divergence.userValue
                )} here instead.`}
            </div>
          ) : (
            <div className="text-[12px] text-zinc-300 leading-relaxed italic max-w-xl mx-auto">
              {step.note || " "}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
