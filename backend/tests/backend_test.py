"""Backend tests for JavaDSA Lab Phase 2."""
import os
import json
import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/") if os.environ.get("REACT_APP_BACKEND_URL") else None
if not BASE_URL:
    # Read from frontend/.env
    from pathlib import Path
    for line in Path("/app/frontend/.env").read_text().splitlines():
        if line.startswith("REACT_APP_BACKEND_URL="):
            BASE_URL = line.split("=", 1)[1].strip().rstrip("/")

API = f"{BASE_URL}/api"

EXPECTED_COUNTS = {
    "arrays": 12, "strings": 8, "recursion": 4, "sorting": 4,
    "searching": 2, "linked-lists": 4, "stacks": 3, "queues": 3, "hashing": 3,
}

NEW_ARRAYS = [
    "array-missing-number", "array-move-zeros", "array-is-sorted",
    "array-pair-sum", "array-merge-sorted", "array-intersection",
    "array-subarray-sum",
]

TRACE_PROGRAMS = [
    "array-max-min", "array-second-largest", "array-duplicates",
    "array-move-zeros", "array-subarray-sum",
    "string-palindrome", "string-reverse", "string-anagram",
    "stack-push-pop", "stack-balanced-parens",
    "queue-array", "queue-two-stacks", "queue-circular",
]


# --- Topics endpoint ---
def test_topics_counts():
    r = requests.get(f"{API}/topics", timeout=30)
    assert r.status_code == 200
    data = r.json()
    assert "topics" in data
    topics = {t["id"]: t for t in data["topics"]}
    assert len(topics) == 9
    for tid, count in EXPECTED_COUNTS.items():
        assert tid in topics, f"Missing topic {tid}"
        assert len(topics[tid]["programs"]) == count, f"{tid}: expected {count} got {len(topics[tid]['programs'])}"
    total = sum(len(t["programs"]) for t in data["topics"])
    assert total == 43


# --- Program details for new arrays ---
@pytest.mark.parametrize("pid", NEW_ARRAYS)
def test_new_arrays_program_details(pid):
    r = requests.get(f"{API}/programs/{pid}", timeout=30)
    assert r.status_code == 200, f"{pid}: {r.status_code}"
    body = r.json()
    p = body["program"]
    for field in ("statement", "approach", "stub", "solution", "walkthrough", "complexity", "bugs", "visualizer"):
        assert field in p and p[field], f"{pid} missing/empty: {field}"
    assert p["visualizer"]["type"] == "array-boxes", f"{pid} viz type"
    assert p.get("sampleTests") and len(p["sampleTests"]) > 0, f"{pid} no sampleTests"


# --- Execute + trace verification (via /api/execute-reference — traced code is backend-only) ---
@pytest.mark.parametrize("pid", TRACE_PROGRAMS)
def test_execute_trace(pid):
    r = requests.post(
        f"{API}/execute-reference",
        json={"program_id": pid, "stdin": "", "timeout_s": 10},
        timeout=30,
    )
    assert r.status_code == 200
    body = r.json()
    assert body["outcome"] == "success", (
        f"{pid}: {body.get('outcome')} stderr={(body.get('stderr') or '')[:200]}"
        f" compile={(body.get('compile_stderr') or '')[:200]}"
    )
    trace_lines = [l for l in body["stdout"].split("\n") if l.startswith("TRACE:")]
    assert len(trace_lines) > 0, f"{pid}: no TRACE lines. stdout={body['stdout'][:200]}"
    for line in trace_lines[:3]:
        json.loads(line[len("TRACE:"):])


def test_program_response_has_no_tracer():
    """The clean solution served to the frontend must never contain the tracer helper."""
    for pid in TRACE_PROGRAMS:
        prog = requests.get(f"{API}/programs/{pid}", timeout=30).json()["program"]
        sol = prog.get("solution", "")
        assert "static void trace" not in sol, f"{pid} still leaks trace helper"
        assert "static void traceMap" not in sol, f"{pid} still leaks traceMap helper"
        assert "static void traceStack" not in sol, f"{pid} still leaks traceStack helper"
        assert "static void traceQueue" not in sol, f"{pid} still leaks traceQueue helper"
        assert "traceCode" not in prog, f"{pid} leaks the internal traceCode field"


# --- Compile error ---
def test_execute_compile_error():
    buggy = "public class Main { public static void main(String[] args) { int x = ; } }"
    r = requests.post(f"{API}/execute", json={"code": buggy, "stdin": "", "timeout_s": 6}, timeout=20)
    assert r.status_code == 200
    body = r.json()
    assert body["outcome"] == "compile_error"
    assert body["compile_stderr"], "compile_stderr should be populated"


# --- Execute compare: matching (clean solution vs its own traced reference) ---
def test_compare_matching():
    prog = requests.get(f"{API}/programs/array-max-min", timeout=30).json()["program"]
    r = requests.post(f"{API}/execute-compare", json={
        "user_code": prog["solution"],  # clean, no traces
        "program_id": "array-max-min",
        "stdin": "",
        "timeout_s": 10,
    }, timeout=30)
    assert r.status_code == 200
    body = r.json()
    # Clean solution stdout matches reference stdout after stripping trace lines →
    # backend reports all_matched even though user emitted no TRACE lines.
    assert body["all_matched"] is True
    assert body["divergence"] is None


# --- Execute compare: wrong answer, user has no traces ---
def test_compare_cell_divergence():
    """User's buggy code (no tracer) diverges from the reference. Bug highlighter
    falls back to stdout compare + returns a divergence with a message referencing
    the printed answers."""
    buggy = (
        "public class Main {\n"
        "  public static int[] findMaxMin(int[] arr) {\n"
        "    int max = arr[0], min = arr[0];\n"
        "    for (int i = 1; i < arr.length; i++) {\n"
        "      if (arr[i] > max) max = arr[i];\n"
        "      // BUG: forgot to update min\n"
        "    }\n"
        "    return new int[]{max, min};\n"
        "  }\n"
        "  public static void main(String[] args) {\n"
        "    int[] arr = {3, 1, 9, 7, 4};\n"
        "    int[] r = findMaxMin(arr);\n"
        "    System.out.println(\"max = \" + r[0] + \", min = \" + r[1]);\n"
        "  }\n"
        "}\n"
    )
    r = requests.post(f"{API}/execute-compare", json={
        "user_code": buggy,
        "program_id": "array-max-min",
        "stdin": "",
        "timeout_s": 10,
    }, timeout=30)
    assert r.status_code == 200
    body = r.json()
    assert body["all_matched"] is False
    assert body["divergence"] is not None
    msg = body["divergence"]["message"].lower()
    assert "printed" in msg or "reference" in msg or "ends up" in msg


# --- Execute compare: structural (no trace) — user code without trace prints ---
def test_compare_no_trace_wrong_answer():
    prog = requests.get(f"{API}/programs/array-max-min", timeout=30).json()["program"]
    solution = prog["solution"]
    # user_code: minimal Java that prints garbage, no TRACE lines
    user_code = (
        "public class Main {\n"
        "  public static void main(String[] args) {\n"
        "    System.out.println(\"nope\");\n"
        "  }\n"
        "}\n"
    )
    stdin = prog["sampleTests"][0].get("input", "")
    r = requests.post(f"{API}/execute-compare", json={
        "user_code": user_code,
        "program_id": "array-max-min",
        "stdin": stdin,
        "timeout_s": 10,
    }, timeout=30)
    assert r.status_code == 200
    body = r.json()
    assert body["all_matched"] is False
    assert body["divergence"] is not None
    assert "printed" in body["divergence"]["message"].lower() or "ends up" in body["divergence"]["message"].lower()
