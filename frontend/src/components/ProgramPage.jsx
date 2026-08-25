import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import axios from "axios";
import Editor from "@monaco-editor/react";
import { SafeDiffEditor } from "@/components/SafeDiffEditor";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  Play,
  RotateCcw,
  Eye,
  EyeOff,
  Loader2,
  Sun,
  Moon,
  ArrowLeft,
  Share2,
  Plus,
  Trash2,
  Check,
  X,
} from "lucide-react";
import { API } from "@/App";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { StepVisualizer } from "@/components/visualizers/StepVisualizer";
import { Bug } from "lucide-react";
import { MascotCelebration } from "@/components/MascotCelebration";
import { hintForError, hintForWrong } from "@/lib/mascotHint";

// --- helpers: URL-safe base64 for share links ---
function encodeShare(code) {
  try {
    const utf8 = new TextEncoder().encode(code);
    let bin = "";
    utf8.forEach((b) => (bin += String.fromCharCode(b)));
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  } catch {
    return "";
  }
}
function decodeShare(s) {
  try {
    const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
    const pad = b64.length % 4 ? 4 - (b64.length % 4) : 0;
    const bin = atob(b64 + "=".repeat(pad));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function ProgramPage({ editorTheme, setEditorTheme, markSolved, solved }) {
  const { programId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [attemptCode, setAttemptCode] = useState("");
  // Which programId the current attemptCode/stdin/tests state is hydrated for.
  // Guards the persistence effects against a race where programId flips before
  // the new program's data has been fetched, which would otherwise write the
  // OUTGOING program's code under the INCOMING program's draft key.
  const hydratedFor = useRef(null);
  const [viewMode, setViewMode] = useState("attempt"); // 'attempt' | 'solution'
  const [revealed, setRevealed] = useState(false);
  const [stdin, setStdin] = useState("");

  // Custom test cases: [{ id, input, expected, status: 'idle'|'running'|'pass'|'fail', actual?: string }]
  const [tests, setTests] = useState([]);
  const [runningAll, setRunningAll] = useState(false);

  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [tab, setTab] = useState("output");
  // { expected, actual, sampleLabel } when the run compiles but produces the wrong answer
  const [wrongAnswer, setWrongAnswer] = useState(null);
  // Fires the penguin mascot with a state-aware animation on every run outcome.
  // { key: unique per event so re-running re-triggers, state: solved|pass|wrong|error,
  //   hint: optional speech-bubble one-liner }
  const [celebrateKey, setCelebrateKey] = useState(null);
  const [celebrateState, setCelebrateState] = useState("pass");
  const [celebrateHint, setCelebrateHint] = useState(null);
  const fireMascot = (state, hint = null) => {
    setCelebrateState(state);
    setCelebrateHint(hint);
    setCelebrateKey(`${programId}-${Date.now()}-${state}`);
  };

  // Bug highlighter state
  const [compareResult, setCompareResult] = useState(null); // { user_trace, solution_trace, divergence, all_matched, note }
  const [comparing, setComparing] = useState(false);

  const editorRef = useRef(null);
  const runHandlerRef = useRef(() => {});
  const draftKey = `draft:${programId}`;
  const stdinKey = `stdin:${programId}`;
  const testsKey = `tests:${programId}`;

  useEffect(() => {
    setLoading(true);
    setResult(null);
    setCompareResult(null);
    setRevealed(false);
    setViewMode("attempt");
    // Mark hydration as stale until the new program's fetch resolves.
    hydratedFor.current = null;
    // Optimistically blank per-program state so the editor / stdin / tests
    // can't render leftovers from the previous program while the fetch is in
    // flight (and can't get persisted under the new program's key).
    setAttemptCode("");
    setStdin("");
    setTests([]);
    axios
      .get(`${API}/programs/${programId}`)
      .then((res) => {
        setData(res.data);
        // Priority: ?share= in URL > saved draft > stub
        const shared = searchParams.get("share");
        const decoded = shared ? decodeShare(shared) : null;
        let savedDraft = localStorage.getItem(`draft:${programId}`);
        // Auto-cleanup: discard any draft that predates the tracer-hiding
        // migration (would still contain the visualizer plumbing).
        if (savedDraft && /static\s+void\s+trace(Map|Stack|Queue)?\s*\(/.test(savedDraft)) {
          localStorage.removeItem(`draft:${programId}`);
          savedDraft = null;
        }
        if (decoded) {
          setAttemptCode(decoded);
          toast.success("Loaded shared code into your editor");
        } else {
          setAttemptCode(savedDraft ?? res.data.program.stub);
        }
        setStdin(localStorage.getItem(`stdin:${programId}`) ?? "");
        try {
          const savedTests = JSON.parse(
            localStorage.getItem(`tests:${programId}`) ?? "null"
          );
          if (Array.isArray(savedTests) && savedTests.length > 0) {
            setTests(
              savedTests.map((t) => ({ ...t, status: "idle", actual: undefined }))
            );
          } else {
            // Preload sample tests on first visit if the program bundles any
            const samples = res.data.program.sampleTests || [];
            setTests(
              samples.map((s, i) => ({
                id: `sample-${i}-${Date.now()}`,
                input: s.input ?? "",
                expected: s.expected ?? "",
                status: "idle",
              }))
            );
          }
        } catch {
          setTests([]);
        }
      })
      .catch((err) => {
        console.error(err);
        toast.error("Could not load this program");
      })
      .finally(() => {
        // Mark this programId as fully hydrated — from here on, the persistence
        // effects can safely write to localStorage keyed by this programId.
        hydratedFor.current = programId;
        setLoading(false);
      });
  }, [programId]);

  // Persist attempt draft (debounced-lite: on every change is fine for text)
  useEffect(() => {
    if (!data) return;
    if (hydratedFor.current !== programId) return;
    if (viewMode !== "attempt") return;
    if (attemptCode === data.program.stub) {
      localStorage.removeItem(draftKey);
    } else {
      localStorage.setItem(draftKey, attemptCode);
    }
  }, [attemptCode, viewMode, data, draftKey, programId]);

  // Persist stdin per program
  useEffect(() => {
    if (hydratedFor.current !== programId) return;
    if (stdin) localStorage.setItem(stdinKey, stdin);
    else localStorage.removeItem(stdinKey);
  }, [stdin, stdinKey, programId]);

  // Persist tests per program (input/expected only, not transient status)
  useEffect(() => {
    if (!data) return;
    if (hydratedFor.current !== programId) return;
    const persistable = tests.map(({ id, input, expected }) => ({ id, input, expected }));
    if (persistable.length === 0) localStorage.removeItem(testsKey);
    else localStorage.setItem(testsKey, JSON.stringify(persistable));
  }, [tests, testsKey, data, programId]);

  const program = data?.program;
  const topic = data?.topic;
  const isSolved = solved?.has(programId);

  // Parse visualizer trace lines from stdout if the program supports it
  const vizMeta = program?.visualizer;
  const vizType = vizMeta?.type || "array-boxes";
  const traceMarker = vizMeta?.traceMarker || "TRACE:";

  const parseTrace = (stdout) => {
    if (!vizMeta || !stdout) return [];
    const out = [];
    for (const line of stdout.split("\n")) {
      if (line.startsWith(traceMarker)) {
        try {
          out.push(JSON.parse(line.slice(traceMarker.length)));
        } catch {
          // ignore malformed
        }
      }
    }
    return out;
  };

  // Steps to show: if compareResult exists prefer its solution trace (they include everything)
  const traceSteps = compareResult?.solution_trace?.length
    ? compareResult.solution_trace
    : parseTrace(result?.stdout);
  const displayStdout = vizMeta && result?.stdout
    ? result.stdout
        .split("\n")
        .filter((l) => !l.startsWith(traceMarker))
        .join("\n")
    : result?.stdout;

  const isDiffMode = viewMode === "diff";
  // program.solution is now the clean version (backend strips traceCode).
  // The traced reference lives server-side and is executed via
  // /api/execute-reference when the user runs the solution as-is.
  const currentCode = viewMode === "solution" ? program?.solution : attemptCode;
  const displayedCode = currentCode;

  const handleRun = async () => {
    if (!currentCode?.trim()) return;
    setRunning(true);
    setResult(null);
    setCompareResult(null);
    setWrongAnswer(null);
    setTab("output");
    try {
      // When running the pristine reference solution, ask the backend to run
      // its own traced copy so the visualizer animates without the tracer
      // ever being sent to the client.
      const useReference =
        viewMode === "solution" && currentCode === program?.solution;
      const res = useReference
        ? await axios.post(`${API}/execute-reference`, {
            program_id: programId,
            stdin: stdin,
            timeout_s: 6,
          })
        : await axios.post(`${API}/execute`, {
            code: currentCode,
            stdin: stdin,
            timeout_s: 6,
          });
      setResult(res.data);
      if (res.data.outcome === "compile_error" || res.data.outcome === "runtime_error") {
        setTab("errors");
      }
      // Award "solved" only when the user genuinely attempted:
      //   1. In Attempt view (never for Show Solution / Diff)
      //   2. Their code differs from the untouched stub
      //   3. Program compiled + ran successfully
      // NOTE: The main Run button is now purely EXPLORATORY (LeetCode-style
      // "Run" vs "Submit"). We no longer compare stdout against sampleTests
      // here, so users can edit main() with their own inputs and see their
      // output without a Wrong-Answer banner. Grading happens ONLY when the
      // user clicks "Run All" on the tests panel (see runAllTests below).
      const stub = program?.stub ?? "";
      const attemptedForReal =
        viewMode === "attempt" &&
        attemptCode.trim() !== stub.trim() &&
        res.data.outcome === "success";

      if (attemptedForReal) {
        fireMascot("pass");
      } else if (
        (res.data.outcome === "compile_error" || res.data.outcome === "runtime_error") &&
        viewMode === "attempt"
      ) {
        fireMascot("error", hintForError(res.data.stderr, res.data.compile_stderr));
      }
    } catch (err) {
      console.error(err);
      const msg = err?.response?.data?.detail || err.message || "Execution failed";
      setResult({ outcome: "error", stderr: String(msg) });
      setTab("errors");
      toast.error("Execution failed");
    } finally {
      setRunning(false);
    }
  };

  const handleReset = () => {
    if (viewMode === "solution") {
      // Reset just returns editor to solution as-is
      return;
    }
    setAttemptCode(program.stub);
    localStorage.removeItem(draftKey);
    setResult(null);
    setCompareResult(null);
    toast("Editor reset to starter code");
  };

  const handleCompare = async () => {
    if (!attemptCode?.trim() || !program?.solution) return;
    setComparing(true);
    setTab("output");
    try {
      // Send program_id so the backend uses its own traced reference —
      // the tracer helper never crosses the wire.
      const res = await axios.post(`${API}/execute-compare`, {
        user_code: attemptCode,
        program_id: programId,
        stdin: stdin,
        timeout_s: 8,
      });
      setCompareResult(res.data);
      setResult(res.data.user);
      if (res.data.all_matched) {
        toast.success("Your logic matches the reference at every step");
      } else if (res.data.divergence) {
        toast.error("Divergence found — see the visualizer");
      } else if (res.data.note) {
        toast(res.data.note);
      }
    } catch (err) {
      console.error(err);
      const msg = err?.response?.data?.detail || err.message || "Compare failed";
      toast.error(String(msg));
    } finally {
      setComparing(false);
    }
  };

  const handleReveal = () => {
    setRevealed(true);
    setViewMode("solution");
    toast.success("Solution revealed");
    setTimeout(() => {
      const el = document.getElementById("walkthrough");
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 200);
  };

  // Keep the latest handleRun in a ref so Monaco's static command can call it
  runHandlerRef.current = handleRun;

  const handleShare = async () => {
    const encoded = encodeShare(currentCode || "");
    const url = `${window.location.origin}/program/${programId}?share=${encoded}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Share link copied to clipboard");
    } catch {
      // Fallback: put it in the URL so the user can copy manually
      setSearchParams({ share: encoded });
      toast("Share link ready in URL bar");
    }
  };

  // --- Custom test cases ---
  const addTest = () => {
    setTests((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, input: "", expected: "", status: "idle" },
    ]);
  };
  const updateTest = (id, patch) => {
    setTests((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...patch, status: "idle", actual: undefined } : t))
    );
  };
  const removeTest = (id) => {
    setTests((prev) => prev.filter((t) => t.id !== id));
  };
  const runSingleTest = async (id) => {
    const test = tests.find((t) => t.id === id);
    if (!test) return { passed: false, outcome: "error" };
    setTests((prev) => prev.map((t) => (t.id === id ? { ...t, status: "running" } : t)));
    try {
      const res = await axios.post(`${API}/execute`, {
        code: currentCode,
        stdin: test.input,
        timeout_s: 6,
      });
      const stripTrace = (s) =>
        (s ?? "")
          .split("\n")
          .filter((l) => !l.startsWith(traceMarker))
          .join("\n");
      const stdout = stripTrace(res.data.stdout).replace(/\s+$/g, "");
      const expected = test.expected.replace(/\s+$/g, "");
      const passed = res.data.outcome === "success" && stdout === expected;
      const actual =
        stripTrace(res.data.stdout) ||
        res.data.stderr ||
        res.data.compile_stderr ||
        "";
      setTests((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, status: passed ? "pass" : "fail", actual } : t
        )
      );
      return {
        passed,
        outcome: res.data.outcome,
        expected,
        stdout,
        stderr: res.data.stderr,
        compileStderr: res.data.compile_stderr,
        label: test.label,
      };
    } catch (err) {
      setTests((prev) =>
        prev.map((t) => (t.id === id ? { ...t, status: "fail", actual: String(err.message) } : t))
      );
      return { passed: false, outcome: "error", stderr: String(err.message) };
    }
  };
  const runAllTests = async () => {
    if (tests.length === 0) return;
    setRunningAll(true);
    let allPass = true;
    let firstFailure = null; // { outcome, expected, stdout, stderr, compileStderr }
    for (const t of tests) {
      const r = await runSingleTest(t.id);
      if (!r.passed) {
        allPass = false;
        if (!firstFailure) firstFailure = r;
      }
    }
    setRunningAll(false);
    if (allPass) {
      toast.success(`All ${tests.length} tests passed`);
      // Fresh solve — mark and celebrate. Guard so re-passing doesn't re-fire "solved".
      if (
        viewMode === "attempt" &&
        attemptCode.trim() !== (program?.stub ?? "").trim() &&
        !isSolved
      ) {
        markSolved?.(programId);
        fireMascot("solved");
      } else if (viewMode === "attempt") {
        fireMascot("pass");
      }
    } else {
      toast("Some tests failed — check the panel");
      if (viewMode === "attempt" && firstFailure) {
        const isErr =
          firstFailure.outcome === "compile_error" ||
          firstFailure.outcome === "runtime_error" ||
          firstFailure.outcome === "error";
        if (isErr) {
          fireMascot("error", hintForError(firstFailure.stderr, firstFailure.compileStderr));
        } else {
          // Show the expected-vs-actual diff banner in the output panel so the
          // user can see WHY the graded run failed.
          setWrongAnswer({
            sampleLabel: firstFailure.label || "a test",
            expected: firstFailure.expected ?? "",
            actual: firstFailure.stdout ?? "",
          });
          fireMascot("wrong", hintForWrong(firstFailure.expected, firstFailure.stdout));
        }
      }
    }
  };

  if (loading || !program) {
    return (
      <div className="h-full flex items-center justify-center text-zinc-500" data-testid="program-loading">
        <Loader2 className="animate-spin" size={20} />
        <span className="ml-2 text-sm">Loading program…</span>
      </div>
    );
  }

  const difficultyClass =
    program.difficulty === "Easy" ? "difficulty-easy" : "difficulty-medium";

  return (
    <div className="h-full flex flex-col md:flex-row overflow-hidden" data-testid="program-page">
      <MascotCelebration
        trigger={celebrateKey}
        state={celebrateState}
        hint={celebrateHint}
        duration={4200}
      />
      {/* LEFT: Reading pane */}
      <div
        className="w-full md:w-1/2 h-1/2 md:h-full overflow-y-auto border-b md:border-b-0 md:border-r border-[#262626]"
        data-testid="reading-pane"
      >
        <div className="p-6 md:p-10 max-w-2xl">
          {/* Breadcrumb */}
          <motion.div
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3 }}
            key={`crumb-${programId}`}
            className="flex items-center gap-2 text-[11px] tracking-wider uppercase text-zinc-500 mb-4"
          >
            <ArrowLeft size={12} />
            <span>{topic.title}</span>
          </motion.div>

          {/* Title + difficulty */}
          <motion.div
            key={`title-${programId}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.05 }}
            className="flex items-start gap-3 flex-wrap mb-2"
          >
            <h1
              data-testid="program-title"
              className="text-3xl md:text-4xl font-medium tracking-tight leading-tight flex-1 min-w-0"
            >
              {program.title}
            </h1>
            {isSolved && (
              <motion.span
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 400, damping: 20 }}
                data-testid="solved-badge"
                className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
              >
                ✓ Solved
              </motion.span>
            )}
            <span
              data-testid="program-difficulty"
              className={`${difficultyClass} px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider`}
            >
              {program.difficulty}
            </span>
          </motion.div>

          {/* Problem statement */}
          <section className="mt-8">
            <h2 className="text-[11px] tracking-[0.22em] uppercase text-[#0055FF] mb-3 font-medium">
              Problem
            </h2>
            <pre className="whitespace-pre-wrap text-[14px] text-zinc-300 leading-relaxed font-sans">
              {program.statement}
            </pre>
          </section>

          {/* Approach */}
          <section className="mt-8">
            <h2 className="text-[11px] tracking-[0.22em] uppercase text-zinc-500 mb-3 font-medium">
              Approach
            </h2>
            <p className="text-[14px] text-zinc-300 leading-relaxed">
              {program.approach}
            </p>
          </section>

          {/* Show Solution */}
          <div className="mt-10">
            {!revealed ? (
              <motion.button
                onClick={handleReveal}
                data-testid="show-solution-button"
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                animate={{ boxShadow: ["0 0 0 rgba(0,85,255,0)", "0 0 20px rgba(0,85,255,0.35)", "0 0 0 rgba(0,85,255,0)"] }}
                transition={{ boxShadow: { duration: 2.6, repeat: Infinity, ease: "easeInOut" } }}
                className="w-full flex items-center justify-center gap-2 h-12 border-2 border-[#0055FF] text-white hover:bg-[#0055FF] transition-colors duration-150 text-[13px] font-medium uppercase tracking-wider"
              >
                <Eye size={16} />
                Show Solution
              </motion.button>
            ) : (
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex border border-[#333]" data-testid="view-mode-toggle">
                  <button
                    onClick={() => setViewMode("attempt")}
                    data-testid="view-attempt-btn"
                    className={`h-9 px-3 text-[12px] uppercase tracking-wider transition-colors ${
                      viewMode === "attempt"
                        ? "bg-[#1A1A1A] text-white"
                        : "text-zinc-500 hover:text-white"
                    }`}
                  >
                    Your attempt
                  </button>
                  <button
                    onClick={() => setViewMode("solution")}
                    data-testid="view-solution-btn"
                    className={`h-9 px-3 text-[12px] uppercase tracking-wider transition-colors ${
                      viewMode === "solution"
                        ? "bg-[#1A1A1A] text-white"
                        : "text-zinc-500 hover:text-white"
                    }`}
                  >
                    Solution
                  </button>
                  <button
                    onClick={() => setViewMode("diff")}
                    data-testid="view-diff-btn"
                    className={`h-9 px-3 text-[12px] uppercase tracking-wider transition-colors ${
                      viewMode === "diff"
                        ? "bg-[#1A1A1A] text-white"
                        : "text-zinc-500 hover:text-white"
                    }`}
                  >
                    Diff
                  </button>
                </div>
                <button
                  onClick={() => setRevealed(false)}
                  data-testid="hide-solution-btn"
                  className="h-9 px-3 text-[12px] uppercase tracking-wider text-zinc-500 hover:text-white flex items-center gap-1.5"
                >
                  <EyeOff size={14} />
                  Hide
                </button>
              </div>
            )}
          </div>

          {/* Custom Test Cases */}
          <section className="mt-10" data-testid="tests-section">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[11px] tracking-[0.22em] uppercase text-zinc-500 font-medium">
                Your test cases
              </h2>
              <div className="flex items-center gap-1">
                {tests.length > 0 && (
                  <button
                    onClick={runAllTests}
                    disabled={runningAll}
                    data-testid="run-all-tests-btn"
                    className="h-7 px-2.5 flex items-center gap-1.5 text-[10px] uppercase tracking-wider border border-[#0055FF] text-[#93C5FD] hover:bg-[#0055FF] hover:text-white transition-colors disabled:opacity-50"
                  >
                    {runningAll ? <Loader2 size={11} className="animate-spin" /> : <Play size={11} />}
                    Run all
                  </button>
                )}
                <button
                  onClick={addTest}
                  data-testid="add-test-btn"
                  className="h-7 px-2.5 flex items-center gap-1.5 text-[10px] uppercase tracking-wider border border-[#333] text-zinc-300 hover:border-[#0055FF] hover:text-white transition-colors"
                >
                  <Plus size={11} />
                  Add test
                </button>
              </div>
            </div>
            {tests.length === 0 ? (
              <p className="text-[12px] text-zinc-500 leading-relaxed">
                Add your own <span className="mono">stdin → expected stdout</span> pairs to spot-check your solution. Whitespace at the end is ignored on comparison.
              </p>
            ) : (
              <div className="space-y-2">
                {tests.map((t, idx) => (
                  <div
                    key={t.id}
                    data-testid={`test-case-${idx}`}
                    className="border border-[#262626] bg-[#0F0F0F]"
                  >
                    <div className="flex items-center justify-between px-3 h-8 border-b border-[#262626]">
                      <div className="flex items-center gap-2">
                        <span className="mono text-[10px] text-zinc-500">
                          Test {String(idx + 1).padStart(2, "0")}
                        </span>
                        {t.status === "pass" && (
                          <span data-testid={`test-status-${idx}`} className="flex items-center gap-1 text-[10px] text-emerald-400 mono uppercase tracking-wider">
                            <Check size={11} strokeWidth={3} /> Pass
                          </span>
                        )}
                        {t.status === "fail" && (
                          <span data-testid={`test-status-${idx}`} className="flex items-center gap-1 text-[10px] text-red-400 mono uppercase tracking-wider">
                            <X size={11} strokeWidth={3} /> Fail
                          </span>
                        )}
                        {t.status === "running" && (
                          <span data-testid={`test-status-${idx}`} className="flex items-center gap-1 text-[10px] text-zinc-400 mono uppercase tracking-wider">
                            <Loader2 size={11} className="animate-spin" /> Running
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => runSingleTest(t.id)}
                          data-testid={`run-test-${idx}`}
                          className="h-6 px-2 text-[10px] uppercase tracking-wider text-zinc-400 hover:text-white transition-colors flex items-center gap-1"
                        >
                          <Play size={10} /> Run
                        </button>
                        <button
                          onClick={() => removeTest(t.id)}
                          data-testid={`remove-test-${idx}`}
                          className="h-6 w-6 flex items-center justify-center text-zinc-500 hover:text-red-400 transition-colors"
                          aria-label="Remove test"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-[#262626]">
                      <div className="bg-[#0A0A0A] p-2">
                        <div className="mono text-[9px] uppercase tracking-widest text-zinc-500 mb-1">
                          Stdin
                        </div>
                        <textarea
                          value={t.input}
                          onChange={(e) => updateTest(t.id, { input: e.target.value })}
                          data-testid={`test-input-${idx}`}
                          placeholder="input for Scanner"
                          spellCheck={false}
                          className="w-full h-14 bg-transparent mono text-[11px] text-zinc-200 placeholder:text-zinc-600 focus:outline-none resize-none"
                        />
                      </div>
                      <div className="bg-[#0A0A0A] p-2">
                        <div className="mono text-[9px] uppercase tracking-widest text-zinc-500 mb-1">
                          Expected stdout
                        </div>
                        <textarea
                          value={t.expected}
                          onChange={(e) => updateTest(t.id, { expected: e.target.value })}
                          data-testid={`test-expected-${idx}`}
                          placeholder="what println should print"
                          spellCheck={false}
                          className="w-full h-14 bg-transparent mono text-[11px] text-zinc-200 placeholder:text-zinc-600 focus:outline-none resize-none"
                        />
                      </div>
                    </div>
                    {t.status === "fail" && t.actual !== undefined && (
                      <div className="border-t border-[#262626] p-2 bg-[#0A0A0A]">
                        <div className="mono text-[9px] uppercase tracking-widest text-red-400 mb-1">
                          Actual output
                        </div>
                        <pre
                          data-testid={`test-actual-${idx}`}
                          className="mono text-[11px] text-zinc-300 whitespace-pre-wrap"
                        >
                          {t.actual || "(empty)"}
                        </pre>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Gated content */}
          <AnimatePresence>
            {revealed && (
              <motion.div
                key="gated"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.25 }}
                data-testid="gated-content"
              >
                <div className="section-divider" />

                {/* Walkthrough */}
                <section id="walkthrough">
                  <h2 className="text-[11px] tracking-[0.22em] uppercase text-[#0055FF] mb-4 font-medium">
                    Line-by-line walkthrough
                  </h2>
                  <ol className="space-y-4">
                    {program.walkthrough.map((w, i) => (
                      <li key={i} className="flex gap-3" data-testid={`walkthrough-item-${i}`}>
                        <span className="mono text-[11px] text-zinc-600 pt-1 w-6 shrink-0">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <div className="flex-1 min-w-0">
                          <pre className="mono text-[12px] bg-[#0F0F0F] border border-[#262626] px-3 py-1.5 mb-1.5 whitespace-pre-wrap break-words text-[#93C5FD]">
                            {w.line}
                          </pre>
                          <p className="text-[13px] text-zinc-300 leading-relaxed">
                            {w.note}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>

                <div className="section-divider" />

                {/* Complexity */}
                <section>
                  <h2 className="text-[11px] tracking-[0.22em] uppercase text-[#0055FF] mb-3 font-medium">
                    Complexity
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-[#262626] border border-[#262626]" data-testid="complexity-section">
                    <div className="bg-[#0F0F0F] p-4">
                      <div className="mono text-[10px] text-zinc-500 uppercase tracking-widest mb-1">
                        Time
                      </div>
                      <div className="text-[13px] text-zinc-200">
                        {program.complexity.time}
                      </div>
                    </div>
                    <div className="bg-[#0F0F0F] p-4">
                      <div className="mono text-[10px] text-zinc-500 uppercase tracking-widest mb-1">
                        Space
                      </div>
                      <div className="text-[13px] text-zinc-200">
                        {program.complexity.space}
                      </div>
                    </div>
                  </div>
                </section>

                <div className="section-divider" />

                {/* Common Bugs */}
                <section className="pb-6">
                  <h2 className="text-[11px] tracking-[0.22em] uppercase text-[#0055FF] mb-3 font-medium">
                    Common bugs & debugging tips
                  </h2>
                  <ul className="space-y-3" data-testid="common-bugs">
                    {program.bugs.map((b, i) => (
                      <li
                        key={i}
                        data-testid={`bug-item-${i}`}
                        className="flex gap-3 text-[13px] text-zinc-300 leading-relaxed"
                      >
                        <span className="text-amber-500 mono text-[11px] pt-0.5">
                          !
                        </span>
                        <span className="flex-1">{b}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* RIGHT: Editor + Console */}
      <div className="w-full md:w-1/2 h-1/2 md:h-full flex flex-col bg-[#0F0F0F]">
        {/* Editor header */}
        <div className="h-11 flex items-center justify-between px-3 border-b border-[#262626] shrink-0">
          <div className="flex items-center gap-2">
            <span className="mono text-[11px] text-zinc-500 uppercase tracking-widest">
              {isDiffMode
                ? "Diff · your attempt ↔ solution"
                : viewMode === "solution"
                ? "Solution.java"
                : "Main.java"}
            </span>
            {viewMode === "solution" && (
              <span className="text-[10px] text-[#0055FF] uppercase tracking-widest">
                · read-only editable
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={handleShare}
              data-testid="share-btn"
              title="Copy shareable link"
              className="h-8 px-2.5 flex items-center gap-1.5 text-[11px] text-zinc-400 hover:text-white uppercase tracking-wider transition-colors"
            >
              <Share2 size={12} />
              Share
            </button>
            <button
              onClick={() => setEditorTheme()}
              data-testid="editor-theme-btn"
              title="Toggle editor theme"
              className="h-8 w-8 flex items-center justify-center text-zinc-500 hover:text-white transition-colors"
            >
              {editorTheme === "vs-dark" ? <Sun size={14} /> : <Moon size={14} />}
            </button>
            <button
              onClick={handleReset}
              disabled={viewMode === "solution"}
              data-testid="reset-btn"
              title="Reset to starter code"
              className="h-8 px-2.5 flex items-center gap-1.5 text-[11px] text-zinc-400 hover:text-white uppercase tracking-wider transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <RotateCcw size={12} />
              Reset
            </button>
            <button
              onClick={handleRun}
              disabled={running}
              data-testid="run-code-button"
              title="Just runs your code and shows the output — no grading. Use Run All below to check against sample tests."
              className="brand-btn h-8 px-3 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider"
            >
              {running ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <Play size={12} fill="currentColor" />
              )}
              {running ? "Running" : "Run"}
              <span className="hidden lg:inline text-[9px] opacity-70 ml-1">⌘↵</span>
            </button>
            {vizMeta && viewMode === "attempt" && (
              <button
                onClick={handleCompare}
                disabled={comparing || !attemptCode?.trim()}
                data-testid="bug-highlighter-btn"
                title="Run your code + the reference side-by-side and find where they diverge"
                className="h-8 px-2.5 flex items-center gap-1.5 text-[11px] uppercase tracking-wider border border-[#333] text-zinc-300 hover:border-red-400 hover:text-red-300 transition-colors disabled:opacity-40"
              >
                {comparing ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Bug size={12} />
                )}
                <span className="hidden md:inline">Check my logic</span>
              </button>
            )}
          </div>
        </div>

        {/* Monaco Editor / Diff Editor */}
        <div
          className="flex-1 min-h-0"
          data-testid={isDiffMode ? "monaco-diff-editor" : "monaco-editor"}
        >
          {isDiffMode ? (
            <SafeDiffEditor
              key={`${programId}-diff`}
              height="100%"
              language="java"
              theme={editorTheme}
              original={program?.solution ?? ""}
              modified={attemptCode}
              options={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 13,
                minimap: { enabled: false },
                renderSideBySide: true,
                readOnly: true,
                originalEditable: false,
                scrollBeyondLastLine: false,
                enableSplitViewResizing: true,
                renderOverviewRuler: false,
              }}
            />
          ) : (
            <Editor
              key={`${programId}-${viewMode}`}
              height="100%"
              language="java"
              theme={editorTheme}
              value={displayedCode}
              onChange={(val) => {
                if (viewMode === "attempt") setAttemptCode(val ?? "");
                // solution mode: local edits are allowed but not persisted after switch
              }}
              onMount={(editor, monaco) => {
                editorRef.current = editor;
                editor.addCommand(
                  monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter,
                  () => {
                    runHandlerRef.current?.();
                  }
                );
              }}
              options={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 13,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                padding: { top: 12, bottom: 12 },
                tabSize: 4,
                renderLineHighlight: "line",
                smoothScrolling: true,
                cursorBlinking: "smooth",
              }}
            />
          )}
        </div>

        {/* Stdin panel */}
        <div className="border-t border-[#262626] bg-[#0A0A0A] shrink-0" data-testid="stdin-panel">
          <details className="group">
            <summary className="h-8 flex items-center gap-2 px-3 cursor-pointer text-zinc-400 hover:text-white list-none">
              <span className="mono text-[10px] uppercase tracking-widest">Stdin</span>
              <span className="mono text-[9px] text-zinc-600 group-open:hidden">
                {stdin ? `${stdin.length} chars — click to edit` : "empty — click to add input"}
              </span>
              <span className="ml-auto mono text-[10px] text-zinc-600 group-open:text-[#0055FF]">
                ▾
              </span>
            </summary>
            <textarea
              value={stdin}
              onChange={(e) => setStdin(e.target.value)}
              data-testid="stdin-input"
              placeholder="One value per line — read via new Scanner(System.in)"
              spellCheck={false}
              className="w-full h-20 bg-[#0A0A0A] border-t border-[#262626] px-3 py-2 mono text-[12px] text-zinc-200 placeholder:text-zinc-600 focus:outline-none resize-none"
            />
          </details>
        </div>

        {/* Console */}
        <div className="h-56 md:h-64 border-t border-[#262626] bg-[#050505] flex flex-col shrink-0" data-testid="console-pane">
          <Tabs value={tab} onValueChange={setTab} className="flex flex-col h-full">
            <div className="flex items-center justify-between px-3 h-9 border-b border-[#262626] shrink-0">
              <TabsList className="bg-transparent p-0 gap-1 h-auto">
                <TabsTrigger
                  value="output"
                  data-testid="tab-output"
                  className="mono text-[10px] uppercase tracking-widest px-2 py-1 data-[state=active]:bg-[#1A1A1A] data-[state=active]:text-white text-zinc-500 rounded-none border-none"
                >
                  Output
                </TabsTrigger>
                <TabsTrigger
                  value="errors"
                  data-testid="tab-errors"
                  className="mono text-[10px] uppercase tracking-widest px-2 py-1 data-[state=active]:bg-[#1A1A1A] data-[state=active]:text-white text-zinc-500 rounded-none border-none"
                >
                  Errors
                </TabsTrigger>
              </TabsList>
              {result && (
                <motion.div
                  key={result.exec_time_ms + result.outcome}
                  initial={{ opacity: 0, x: 6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.25 }}
                  className="flex items-center gap-3"
                >
                  <span className={`mono text-[10px] uppercase tracking-widest ${outcomeColor(result.outcome)}`} data-testid="run-outcome">
                    {result.outcome.replace("_", " ")}
                  </span>
                  {typeof result.exec_time_ms === "number" && (
                    <span className="mono text-[10px] text-zinc-500" data-testid="exec-time">
                      {result.exec_time_ms} ms
                    </span>
                  )}
                </motion.div>
              )}
            </div>
            <TabsContent value="output" className="flex-1 overflow-y-auto p-3 m-0" data-testid="output-panel">
              {wrongAnswer && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="mb-3 border border-red-600/60 bg-red-950/40"
                  data-testid="wrong-answer-banner"
                >
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-red-600/20 border-b border-red-600/50">
                    <span className="mono text-[10px] uppercase tracking-widest text-red-300 font-semibold">
                      ✕ Wrong Answer
                    </span>
                    <span className="mono text-[10px] text-red-400/80">
                      · on {wrongAnswer.sampleLabel}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-red-900/40">
                    <div className="bg-red-950/30 p-2.5">
                      <div className="mono text-[9px] uppercase tracking-widest text-red-300/80 mb-1">
                        Expected
                      </div>
                      <pre className="mono text-[12px] text-emerald-300 whitespace-pre-wrap">
                        {wrongAnswer.expected || "(empty)"}
                      </pre>
                    </div>
                    <div className="bg-red-950/30 p-2.5">
                      <div className="mono text-[9px] uppercase tracking-widest text-red-300/80 mb-1">
                        Your output
                      </div>
                      <pre className="mono text-[12px] text-red-200 whitespace-pre-wrap">
                        {wrongAnswer.actual || "(empty)"}
                      </pre>
                    </div>
                  </div>
                </motion.div>
              )}
              {!result && !compareResult ? (
                <div className="mono text-[11px] text-zinc-600">
                  Press Run to compile and execute your code.
                </div>
              ) : (result?.stdout || traceSteps.length > 0) ? (
                <>
                  {traceSteps.length > 0 && (
                    <div className="mb-3">
                      <StepVisualizer
                        type={vizType}
                        steps={traceSteps}
                        divergence={compareResult?.divergence || null}
                        allMatched={!!compareResult?.all_matched}
                      />
                    </div>
                  )}
                  {displayStdout && (
                    <motion.pre
                      key={result?.stdout}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25 }}
                      className="mono text-[12px] text-zinc-200 whitespace-pre-wrap"
                    >
                      {displayStdout}
                    </motion.pre>
                  )}
                </>
              ) : (
                <div className="mono text-[11px] text-zinc-600">
                  (no output)
                </div>
              )}
            </TabsContent>
            <TabsContent value="errors" className="flex-1 overflow-y-auto p-3 m-0" data-testid="errors-panel">
              {result?.compile_stderr ? (
                <>
                  <div className="mono text-[10px] text-amber-500 uppercase tracking-widest mb-1.5">
                    Compile error
                  </div>
                  <pre className="mono text-[12px] text-red-400 whitespace-pre-wrap">
                    {result.compile_stderr}
                  </pre>
                </>
              ) : result?.stderr ? (
                <>
                  <div className="mono text-[10px] text-amber-500 uppercase tracking-widest mb-1.5">
                    Runtime error
                  </div>
                  <pre className="mono text-[12px] text-red-400 whitespace-pre-wrap">
                    {result.stderr}
                  </pre>
                </>
              ) : (
                <div className="mono text-[11px] text-zinc-600">
                  No errors reported.
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}

function outcomeColor(outcome) {
  switch (outcome) {
    case "success":
      return "text-emerald-400";
    case "compile_error":
    case "runtime_error":
    case "error":
      return "text-red-400";
    case "timeout":
      return "text-amber-400";
    default:
      return "text-zinc-400";
  }
}
