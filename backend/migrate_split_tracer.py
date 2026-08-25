"""One-off migration: split every solution into two fields.

    solution   = clean code shown to the learner (no trace() helper, no calls)
    traceCode  = original traced code, backend-only (used by /api/execute-reference
                 and /api/execute-compare to feed the visualizer)

After this runs, the frontend never sees `traceCode`.
Idempotent — running again does nothing.
"""
import json
import re
from pathlib import Path

CONTENT = Path("/app/backend/content/programs.json")


HELPER_START = re.compile(
    r"^\s*static\s+(void|int)\s+(trace|traceMap|traceStack|traceQueue|hashBucket)\s*\("
)
HELPER_CALL = re.compile(r"^\s*(trace|traceMap|traceStack|traceQueue)\s*\(")


def _count(line: str, o: str, c: str) -> int:
    net = 0
    in_str = False
    prev = ""
    for ch in line:
        if ch == '"' and prev != "\\":
            in_str = not in_str
        elif not in_str:
            if ch == o:
                net += 1
            elif ch == c:
                net -= 1
        prev = ch
    return net


def strip_tracer(code: str) -> str:
    if not code:
        return code
    out, mode = [], "normal"
    brace = paren = 0
    saw_open = False
    for line in code.split("\n"):
        if mode == "helper-body":
            brace += _count(line, "{", "}")
            if "{" in line:
                saw_open = True
            if saw_open and brace <= 0:
                mode, brace, saw_open = "normal", 0, False
            continue
        if mode == "call-continuation":
            paren += _count(line, "(", ")")
            if paren <= 0:
                mode, paren = "normal", 0
            continue
        if HELPER_START.match(line):
            mode = "helper-body"
            brace = _count(line, "{", "}")
            saw_open = "{" in line
            if saw_open and brace <= 0:
                mode, brace, saw_open = "normal", 0, False
            continue
        if HELPER_CALL.match(line):
            paren = _count(line, "(", ")")
            if paren > 0:
                mode = "call-continuation"
            continue
        out.append(line)
    return re.sub(r"\n{3,}", "\n\n", "\n".join(out))


def has_tracer(code: str) -> bool:
    return "static void trace" in (code or "") or "static void traceMap" in (code or "") \
        or "static void traceStack" in (code or "") or "static void traceQueue" in (code or "")


def main():
    data = json.loads(CONTENT.read_text())
    split_count = 0
    for topic in data["topics"]:
        for p in topic["programs"]:
            sol = p.get("solution", "")
            if not has_tracer(sol):
                continue
            if "traceCode" in p:
                # Already migrated — refresh anyway from traceCode (source of truth)
                traced = p["traceCode"]
            else:
                traced = sol
            clean = strip_tracer(traced)
            p["traceCode"] = traced
            p["solution"] = clean
            split_count += 1

    CONTENT.write_text(json.dumps(data, indent=2))
    print(f"Split {split_count} solutions into (solution + traceCode).")


if __name__ == "__main__":
    main()
