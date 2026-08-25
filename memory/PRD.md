# JavaDSA Lab — PRD

## Original Problem Statement
Build JavaDSA Lab, a beginner-to-intermediate learning platform for Data Structures & Algorithms in Java. Every concept = one runnable, editable, debuggable Java program with plain-English explanation + line-by-line walkthrough. Phase 1 & 2 include an in-browser Java compiler/runner (sandboxed), a "try first, then reveal" code editor flow, a step-by-step visualizer using concrete metaphors, and a bug highlighter that pinpoints exactly where user code diverges from the reference.

## Architecture (Feb 2026)
- **Backend**: FastAPI at `/api/*`. Endpoints:
  - `GET /api/topics` — list topics + slim programs
  - `GET /api/programs/{id}` — full program (stub/solution/walkthrough/complexity/bugs/visualizer/sampleTests)
  - `POST /api/execute` — compile+run Java via local `javac`/`java` (OpenJDK 17) in isolated tmp dir with 6–10s timeout, memory- and stack-limited.
  - `POST /api/execute-compare` — Bug Highlighter: runs user + reference solution in parallel with identical stdin, extracts TRACE steps from both, returns first divergence with human-friendly caption.
- **Frontend**: React 19 + react-router 7, `@monaco-editor/react` (+ DiffEditor), framer-motion, shadcn Accordion/Tabs, canvas-confetti for milestone bursts.
- **Content**: `/app/backend/content/programs.json` (39 programs across 9 topics).
- **Visualizers** live in `/app/frontend/src/components/visualizers/`:
  - `StepVisualizer.jsx` — orchestrator with Next/Prev/Auto/Reset controls, captions, divergence overlay
  - `ArrayFrame.jsx` — numbered shelf boxes
  - `StringFrame.jsx` — Scrabble-tile row with index pointer
  - `StackFrame.jsx` — vertical plate pile with top marker
  - `QueueFrame.jsx` — horizontal line with front/back badges

## User Personas
- CS students learning DSA in Java for the first time
- Interview beginners doing warm-up problems
- Self-taught programmers looking for a structured curriculum

## Core Requirements
- In-browser Java compile+run with visible stdout/stderr and compile diagnostics
- Attempt-first UX with a gated "Show Solution" reveal
- Line-by-line walkthrough + complexity + common bugs, hidden until reveal
- Sidebar with topics, top search bar with match-highlighting, responsive layout
- Light/dark editor theme toggle
- Sandboxed subprocess execution — no external code-run APIs
- No login, fast initial load
- Step-by-step visualizer per program with plain-english captions, one operation per frame
- Bug highlighter that freezes on the first diverging step with a red-highlighted cell + caption
- Milestone confetti at 5, 10, 20 solved (not per-run)
- Preloaded sample test case(s) per program

## What's Been Implemented (as of 2026-02, cumulative)
### Content
- **12 topics, 52 programs**:
  - Arrays (12): max-min, reverse, second-largest, rotate, duplicates, missing number, move zeros, is sorted, pair sum, merge sorted, intersection, subarray sum
  - Strings (8): palindrome, reverse, anagram, vowels, compression, **pangram, min-char, max-char**
  - Sorting (5): bubble, selection, insertion, **quicksort, mergesort**
  - Recursion (4): factorial, fibonacci, sum-of-digits, gcd
  - Searching (2): linear, binary
  - Linked Lists (4): traversal, insert-end, delete-value, reverse
  - Stacks (3), Queues (3), Hashing (3)
  - **Trees (3)**: BST Insert, BST Search, BST In-order Traversal
  - **Graphs (3)**: Adjacency List, BFS, DFS
  - **Dynamic Programming (3)**: Fibonacci with Memoization, 0/1 Knapsack, Longest Common Subsequence
- Sample tests preloaded per Arrays / Strings / Stacks / Queues / Hashing / new Sorting program
- Rich TRACE-emitting solutions across **all 52 programs** (every topic instrumented). New visualizer frames: **GridFrame** (2-D DP tables), **LinkedListFrame** (horizontal chain with arrows), **TreeFrame** (downward BST), **GraphFrame** (node-edge SVG).

### Platform
- Sandboxed Java 17 execution (success / compile_error / runtime_error / timeout)
- Monaco editor + DiffEditor with light/dark, per-program stub/solution/diff view
- Show Solution reveal, walkthrough, complexity, bugs — gated
- Sidebar accordion, sidebar search-match highlighting, home page with hero + curriculum grid
- Custom Test Cases panel: add / run / run-all, sample tests preload on first visit
- Stdin panel, share via URL (base64), localStorage draft persistence per program
- Milestone confetti (5 / 10 / 20 solved)

### Phase 2 (this iteration + this task)
- Reusable **StepVisualizer** with Next / Prev / Auto-play / Reset controls + plain-english captions
- Concrete metaphor frames: Arrays, Strings (Scrabble tiles + index pointer), Stacks (plates), Queues (waiting line), **HashMaps (5×2 wall of cubbyholes with collision chains)**, **Trees (downward SVG diagram)**, **Graphs (node-and-edge SVG)**
- **Bug Highlighter** — `/api/execute-compare` endpoint + "Check my logic" button. When user's code diverges from the reference, the visualizer freezes on the first wrong step, red-highlights the specific cell (works for arrays AND hashmap buckets), and shows a kid-friendly caption ("this box should hold X — your code puts Y here").
- Tracers wired to all 3 Hashing programs (hash-frequency, hash-two-sum, hash-first-non-repeating) with sample tests preloaded.
- **Tracer moved 100% backend-only**: solutions in `programs.json` are now split into `solution` (clean, shown to learner) and `traceCode` (backend-only). New `/api/execute-reference` runs the traced version server-side. Automatic localStorage draft cleanup for pre-migration drafts.
- **Solved rule tightened** (LeetCode-style): only marks a program solved when user is in Attempt view, code differs from stub, run succeeds, and output matches the preloaded sample test. Otherwise a red "Wrong Answer" banner with expected vs actual side-by-side.
- **Google auth + per-user progress**: Emergent-managed Google Social Login. New endpoints `/api/auth/session` (exchange OAuth session_id), `/api/auth/me`, `/api/auth/logout`, `/api/auth/progress` (GET/PATCH). Mongo collections: `users`, `user_sessions`, `user_progress`. Frontend: `AuthProvider`, `AuthCallback` component intercepting `#session_id=` fragment, Sign-in button in header with Google mark, avatar+logout menu when signed in. Solved-programs sync between localStorage and server on login (union merge).
- **Cyber-penguin mascot with 4 result-aware states** (2026-02-18): PNG-based mascot at `/app/frontend/public/mascot-penguin.png` renders 4 distinct Framer Motion animations — `solved` (bounce + sparkle burst, green), `pass` (nod, blue), `wrong` (head-shake, red), `error` (dizzy wobble, amber). Each state now shows a **speech bubble** with a specific one-liner tip derived from the actual compiler / runtime error text or the diff between expected and actual output. Hint mapping lives in `/app/frontend/src/lib/mascotHint.js`.
- **Trees topic** (2026-02-18): BST Insert / Search / In-order traversal, each with tree-diagram tracer emitting `{nodes, edges, depth, col, active, visited, inserted, found, comparingWith}`. Downward SVG layout with in-order column allocation.
- **Graphs topic** (2026-02-18): Adjacency list build / BFS / DFS, each with graph-nodes tracer using a fixed grid layout for the sample 5-node graph. Shows visited (green), frontier (amber), active (blue-pulse), plus dashed active edge during traversal.
- **Milestone confetti behind the penguin** (2026-02-18): Confetti origin moved to `(0.95, 0.92)` with `angle: 120` so the burst fires from the penguin's corner and shoots up-and-left.
- **Daily streak flame** (2026-02-18): `StreakBadge` chip pinned above the mascot showing current consecutive-day solve streak. Persistence in localStorage via `/app/frontend/src/lib/streak.js` (`bumpStreak`, `readStreak`). Flame pulses when streak grows; badge stays visible always so kids notice it before leaving.

## Prioritized Backlog

### P1 (deferred to Batch 2)
- Metaphors: Linked Lists (train cars + arrows), HashSets, Trees (growing diagram)
- Tracer rollout to remaining topics: Sorting (3), Searching (2), Recursion (4), Linked Lists (4)
- Sample tests for the topics above

### P2 (new topics)
- Trees — basic BST (insert, search, traversals, height, balance check)
- Graphs — adjacency list, BFS, DFS
- Dynamic Programming — Fibonacci with memoization, 0/1 knapsack basic, LCS intro

### P3 (polish / infrastructure)
- Split ProgramPage.jsx (~1000 lines) into ReadingPane / EditorPane / ConsolePane subcomponents once new features stabilize
- Move content DB from JSON file to MongoDB when >100 programs
- Add "Include tracer helper" toggle in the editor so beginners can auto-instrument their code before running Compare
