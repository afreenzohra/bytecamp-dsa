"""JavaDSA Lab backend — content + sandboxed Java execution."""
import os
import re
import time
import uuid
import shutil
import asyncio
import logging
import tempfile
from pathlib import Path

# On Windows, asyncio's default SelectorEventLoop cannot launch subprocesses
# (asyncio.create_subprocess_exec raises NotImplementedError). The Proactor
# loop supports subprocesses and must be selected before anything else runs.
if os.name == "nt":
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())
from typing import Optional, List
from datetime import datetime, timezone

from fastapi import FastAPI, APIRouter, HTTPException
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from dotenv import load_dotenv

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI(title="JavaDSA Lab")
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("javadsa")

# --- Execution config ---
# Prefer the persistent JDK in /app/tools (survives container refreshes).
# Pick the right arch since preview may be arm64 while production is x86_64;
# fall back to system PATH.
import platform as _platform  # noqa: E402
_ARCH = _platform.machine().lower()
_ARCH_DIR = "jdk17-x86_64" if _ARCH in ("x86_64", "amd64") else "jdk17-aarch64"
_APP_JDK = Path(f"/app/tools/{_ARCH_DIR}/bin")
JAVA_BIN = (
    str(_APP_JDK / "java") if (_APP_JDK / "java").exists()
    else (shutil.which("java") or "java")
)
JAVAC_BIN = (
    str(_APP_JDK / "javac") if (_APP_JDK / "javac").exists()
    else (shutil.which("javac") or "javac")
)
MAX_CODE_CHARS = 50_000
MAX_STDIN_CHARS = 10_000
DEFAULT_TIMEOUT_S = 6
MAX_TIMEOUT_S = 10
CLASS_NAME_RE = re.compile(r"public\s+class\s+([A-Za-z_][A-Za-z0-9_]*)")


class ExecuteRequest(BaseModel):
    code: str = Field(min_length=1, max_length=MAX_CODE_CHARS)
    stdin: str = Field(default="", max_length=MAX_STDIN_CHARS)
    timeout_s: int = Field(default=DEFAULT_TIMEOUT_S, ge=1, le=MAX_TIMEOUT_S)


class ExecuteResponse(BaseModel):
    outcome: str  # success | compile_error | runtime_error | timeout | error
    stdout: str = ""
    stderr: str = ""
    compile_stderr: str = ""
    exit_code: Optional[int] = None
    exec_time_ms: int = 0


class CompareRequest(BaseModel):
    user_code: str = Field(min_length=1, max_length=MAX_CODE_CHARS)
    # Prefer program_id (backend fetches the traced reference server-side).
    # `solution_code` is kept for backward compatibility.
    program_id: Optional[str] = None
    solution_code: Optional[str] = Field(default=None, max_length=MAX_CODE_CHARS)
    stdin: str = Field(default="", max_length=MAX_STDIN_CHARS)
    timeout_s: int = Field(default=DEFAULT_TIMEOUT_S, ge=1, le=MAX_TIMEOUT_S)


class ExecuteReferenceRequest(BaseModel):
    program_id: str
    stdin: str = Field(default="", max_length=MAX_STDIN_CHARS)
    timeout_s: int = Field(default=DEFAULT_TIMEOUT_S, ge=1, le=MAX_TIMEOUT_S)


class Divergence(BaseModel):
    at: int
    wrongCell: Optional[int] = None
    userValue: Optional[str] = None
    expectedValue: Optional[str] = None
    message: str


class CompareResponse(BaseModel):
    user: ExecuteResponse
    solution: ExecuteResponse
    user_trace: list = []
    solution_trace: list = []
    all_matched: bool = False
    divergence: Optional[Divergence] = None
    note: str = ""  # top-level plain-english hint


async def _run(cmd: List[str], cwd: str, timeout: float, stdin: str = "") -> dict:
    """Run subprocess with timeout, return dict of stdout/stderr/code/timed_out."""
    proc = await asyncio.create_subprocess_exec(
        *cmd,
        cwd=cwd,
        stdin=asyncio.subprocess.PIPE,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    try:
        out, err = await asyncio.wait_for(
            proc.communicate(input=stdin.encode("utf-8")), timeout=timeout
        )
        return {
            "stdout": out.decode("utf-8", "replace"),
            "stderr": err.decode("utf-8", "replace"),
            "code": proc.returncode,
            "timed_out": False,
        }
    except asyncio.TimeoutError:
        try:
            proc.kill()
            await proc.wait()
        except Exception:
            pass
        return {"stdout": "", "stderr": "", "code": -1, "timed_out": True}


def _extract_main_class(code: str) -> str:
    """Detect the public class name; fall back to 'Main'."""
    m = CLASS_NAME_RE.search(code)
    return m.group(1) if m else "Main"


@api_router.get("/")
async def root():
    return {"ok": True, "service": "javadsa-lab"}


@api_router.post("/execute", response_model=ExecuteResponse)
async def execute(req: ExecuteRequest):
    return await _execute_java(req.code, req.stdin, req.timeout_s)


async def _execute_java(code: str, stdin: str, timeout_s: int) -> ExecuteResponse:
    started = time.perf_counter()
    main_class = _extract_main_class(code)
    workdir = tempfile.mkdtemp(prefix="jdsa_")
    try:
        src = Path(workdir) / f"{main_class}.java"
        src.write_text(code, encoding="utf-8")

        # Compile
        compile_result = await _run(
            [JAVAC_BIN, "-d", workdir, str(src)],
            cwd=workdir,
            timeout=timeout_s,
        )
        if compile_result["timed_out"]:
            return ExecuteResponse(
                outcome="timeout",
                compile_stderr="Compilation timed out.",
                exec_time_ms=int((time.perf_counter() - started) * 1000),
            )
        if compile_result["code"] != 0:
            return ExecuteResponse(
                outcome="compile_error",
                compile_stderr=compile_result["stderr"],
                exit_code=compile_result["code"],
                exec_time_ms=int((time.perf_counter() - started) * 1000),
            )

        # Run
        run_result = await _run(
            [
                JAVA_BIN,
                "-Xss8m",
                "-Xmx128m",
                "-XX:-UsePerfData",
                "-cp",
                workdir,
                main_class,
            ],
            cwd=workdir,
            timeout=timeout_s,
            stdin=stdin,
        )
        elapsed = int((time.perf_counter() - started) * 1000)
        if run_result["timed_out"]:
            return ExecuteResponse(
                outcome="timeout",
                stderr=f"Execution exceeded {timeout_s}s timeout.",
                exec_time_ms=elapsed,
            )
        outcome = "success" if run_result["code"] == 0 else "runtime_error"
        return ExecuteResponse(
            outcome=outcome,
            stdout=run_result["stdout"],
            stderr=run_result["stderr"],
            exit_code=run_result["code"],
            exec_time_ms=elapsed,
        )
    except FileNotFoundError as exc:
        logger.error("Java toolchain missing: %s", exc)
        return ExecuteResponse(
            outcome="error",
            stderr=(
                "The Java toolchain is not installed in this environment. "
                "Please reinstall OpenJDK 17 (`apt install openjdk-17-jdk-headless`) "
                "or contact support."
            ),
            exec_time_ms=int((time.perf_counter() - started) * 1000),
        )
    except Exception as exc:
        logger.exception("execute failed")
        raise HTTPException(status_code=500, detail=str(exc))
    finally:
        shutil.rmtree(workdir, ignore_errors=True)


def _extract_trace(stdout: str, marker: str = "TRACE:") -> list:
    """Pull JSON trace lines out of stdout; safely skip malformed ones."""
    import json as _json
    steps = []
    for line in (stdout or "").split("\n"):
        if line.startswith(marker):
            try:
                steps.append(_json.loads(line[len(marker):]))
            except Exception:
                continue
    return steps


def _strip_trace(stdout: str, marker: str = "TRACE:") -> str:
    return "\n".join(
        l for l in (stdout or "").split("\n") if not l.startswith(marker)
    )


def _step_key(step: dict) -> dict:
    """Extract the structural fields we compare on (skip `note` since captions may differ)."""
    return {k: v for k, v in step.items() if k != "note"}


def _cell_diff(user_step: dict, sol_step: dict):
    """Given two trace steps, find the first index whose payload value differs.
    Returns (wrongCell, userValue, expectedValue) or (None, None, None)."""
    # Hashmaps: compare bucket-by-bucket, find the first bucket whose contents differ
    if "buckets" in sol_step or "buckets" in user_step:
        u = user_step.get("buckets") or []
        s = sol_step.get("buckets") or []
        for i in range(min(len(u), len(s))):
            if u[i] != s[i]:
                return i, _fmt_bucket(u[i]), _fmt_bucket(s[i])
        if len(u) != len(s):
            return min(len(u), len(s)), None, None
        return None, None, None

    for key in ("arr", "stack", "queue", "chars", "data"):
        if key in sol_step or key in user_step:
            u = user_step.get(key)
            s = sol_step.get(key)
            if u is None or s is None:
                return None, str(u), str(s)
            # For strings, compare char by char
            if isinstance(s, str) and isinstance(u, str):
                for i in range(min(len(u), len(s))):
                    if u[i] != s[i]:
                        return i, u[i], s[i]
                if len(u) != len(s):
                    return min(len(u), len(s)), None, None
                return None, None, None
            if isinstance(s, list) and isinstance(u, list):
                for i in range(min(len(u), len(s))):
                    if u[i] != s[i]:
                        return i, u[i], s[i]
                if len(u) != len(s):
                    return min(len(u), len(s)), None, None
                return None, None, None
    return None, None, None


def _fmt_bucket(entries) -> str:
    if not entries:
        return "empty"
    return ", ".join(f"{e.get('k')}→{e.get('v')}" for e in entries)


@api_router.post("/execute-compare", response_model=CompareResponse)
async def execute_compare(req: CompareRequest):
    """Bug highlighter: run user + solution with same stdin, compare traces."""
    # Prefer server-side traced reference by program_id.
    solution_code = None
    if req.program_id:
        solution_code = _reference_code(req.program_id)
    if not solution_code:
        solution_code = req.solution_code
    if not solution_code:
        raise HTTPException(
            status_code=400,
            detail="Provide either program_id or solution_code",
        )

    # Run both in parallel
    user_res, sol_res = await asyncio.gather(
        _execute_java(req.user_code, req.stdin, req.timeout_s),
        _execute_java(solution_code, req.stdin, req.timeout_s),
    )

    if sol_res.outcome != "success":
        return CompareResponse(
            user=user_res,
            solution=sol_res,
            note="Reference solution did not run cleanly — check the sandbox logs.",
        )

    sol_trace = _extract_trace(sol_res.stdout)
    user_trace = _extract_trace(user_res.stdout)

    # If the user's code did not produce trace lines, fall back to final stdout compare.
    if not user_trace:
        user_final = _strip_trace(user_res.stdout).rstrip()
        sol_final = _strip_trace(sol_res.stdout).rstrip()
        matched = user_res.outcome == "success" and user_final == sol_final
        if matched:
            return CompareResponse(
                user=user_res,
                solution=sol_res,
                solution_trace=sol_trace,
                all_matched=True,
                note="Your final answer matches the reference. Walk through the solution's steps to see how it builds up.",
            )
        # Freeze at the last solution step and show what SHOULD have been printed.
        last_at = max(0, len(sol_trace) - 1)
        return CompareResponse(
            user=user_res,
            solution=sol_res,
            solution_trace=sol_trace,
            all_matched=False,
            divergence=Divergence(
                at=last_at,
                message=(
                    f"Your program printed “{user_final[:60]}” but the reference ends up "
                    f"with “{sol_final[:60]}”. Follow the visualizer to see the correct "
                    f"answer forming step by step."
                ),
            ),
            note="Tip: include the trace() helper in your solution to see exactly which step goes wrong.",
        )

    # Both traces exist — compare step-by-step.
    limit = min(len(user_trace), len(sol_trace))
    for i in range(limit):
        u, s = user_trace[i], sol_trace[i]
        # Ignore free-text notes when deciding equality; only structural fields matter.
        if _step_key(u) == _step_key(s):
            continue
        wrong_cell, uv, ev = _cell_diff(u, s)
        if wrong_cell is not None and uv is not None and ev is not None:
            return CompareResponse(
                user=user_res,
                solution=sol_res,
                user_trace=user_trace,
                solution_trace=sol_trace,
                divergence=Divergence(
                    at=i,
                    wrongCell=wrong_cell,
                    userValue=str(uv),
                    expectedValue=str(ev),
                    message=(
                        f"At step {i + 1}, this box (index {wrong_cell}) should hold "
                        f"{ev} — but your code puts {uv} here. The visualizer is "
                        "showing the correct answer; your program diverges from it "
                        "at this exact spot."
                    ),
                ),
            )
        # Structural mismatch without a single cell diff (e.g., pointer moved)
        return CompareResponse(
            user=user_res,
            solution=sol_res,
            user_trace=user_trace,
            solution_trace=sol_trace,
            divergence=Divergence(
                at=i,
                message=(
                    f"At step {i + 1} your pointers or shape don't match the reference. "
                    "Look at the highlighted step and compare with what the solution does."
                ),
            ),
        )

    # One trace is longer/shorter than the other but the shared prefix matches.
    if len(user_trace) != len(sol_trace):
        return CompareResponse(
            user=user_res,
            solution=sol_res,
            user_trace=user_trace,
            solution_trace=sol_trace,
            divergence=Divergence(
                at=min(limit, max(0, len(sol_trace) - 1)),
                message=(
                    f"You produced {len(user_trace)} steps but the reference "
                    f"produced {len(sol_trace)}. You may be looping one too many "
                    "or too few times."
                ),
            ),
        )

    return CompareResponse(
        user=user_res,
        solution=sol_res,
        user_trace=user_trace,
        solution_trace=sol_trace,
        all_matched=True,
        note="Every step matches the reference exactly. Nice work!",
    )


# --- Content endpoints (JSON-file backed) ---
CONTENT_PATH = ROOT_DIR / "content" / "programs.json"


def _load_content() -> dict:
    import json
    with open(CONTENT_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def _reference_code(program_id: str) -> Optional[str]:
    """Return the traced solution for a program if one exists, else the clean solution."""
    data = _load_content()
    for t in data["topics"]:
        for p in t["programs"]:
            if p["id"] == program_id:
                return p.get("traceCode") or p.get("solution")
    return None


@api_router.post("/execute-reference", response_model=ExecuteResponse)
async def execute_reference(req: ExecuteReferenceRequest):
    """Run the program's traced reference solution server-side. The tracer helper
    lives only in the backend content file; it never leaves the server."""
    code = _reference_code(req.program_id)
    if not code:
        raise HTTPException(status_code=404, detail="Program not found")
    return await _execute_java(code, req.stdin, req.timeout_s)


@api_router.get("/topics")
async def get_topics():
    data = _load_content()
    # Return topics + slim program list (id, title, difficulty)
    topics = []
    for t in data["topics"]:
        topics.append({
            "id": t["id"],
            "title": t["title"],
            "description": t.get("description", ""),
            "programs": [
                {"id": p["id"], "title": p["title"], "difficulty": p["difficulty"]}
                for p in t["programs"]
            ],
        })
    return {"topics": topics}


@api_router.get("/programs/{program_id}")
async def get_program(program_id: str):
    data = _load_content()
    for t in data["topics"]:
        for p in t["programs"]:
            if p["id"] == program_id:
                # Never leak the traced version to the frontend.
                clean = {k: v for k, v in p.items() if k != "traceCode"}
                return {"topic": {"id": t["id"], "title": t["title"]}, "program": clean}
    raise HTTPException(status_code=404, detail="Program not found")


app.include_router(api_router)

from auth import make_auth_router  # noqa: E402
app.include_router(make_auth_router(db))

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
