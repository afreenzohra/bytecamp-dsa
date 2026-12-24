"""Sandbox + content tests. Need a JDK on PATH; do NOT need MongoDB."""
import asyncio
import json
import os
import sys
from pathlib import Path

import pytest

os.environ.setdefault("MONGO_URL", "mongodb://localhost:27017")
os.environ.setdefault("DB_NAME", "javadsa_test")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import server  # noqa: E402

HELLO = 'public class Main { public static void main(String[] a){ System.out.println("hi"); } }'


def run(code, stdin="", timeout=5):
    return asyncio.run(server._execute_java(code, stdin, timeout))


@pytest.mark.parametrize("code", [
    HELLO,
    'public final class Foo { public static void main(String[] a){ System.out.println("hi"); } }',
    'class Bar { public static void main(String[] a){ System.out.println("hi"); } }',
    'package x.y;\npublic class P { public static void main(String[] a){ System.out.println("hi"); } }',
    'class Node { int v; }\npublic class Q { static class Inner {} public static void main(String[] a){ System.out.println("hi"); } }',
])
def test_class_shapes_run(code):
    r = run(code)
    assert r.outcome == "success", r
    assert r.stdout.strip() == "hi"


def test_compile_error_does_not_leak_temp_path():
    r = run("public class Main { int x = ; }")
    assert r.outcome == "compile_error"
    assert "jdsa_" not in r.compile_stderr


def test_server_secrets_not_visible_to_user_code():
    os.environ["SUPER_SECRET_TEST"] = "leak"
    r = run('public class Main { public static void main(String[] a){ System.out.println(System.getenv("SUPER_SECRET_TEST")+System.getenv("MONGO_URL")); } }')
    assert r.stdout.strip() == "nullnull"


def test_infinite_loop_times_out():
    r = run("public class Main { public static void main(String[] a){ while(true){} } }", timeout=2)
    assert r.outcome == "timeout"


def test_output_flood_is_capped():
    r = run('public class Main { public static void main(String[] a){ for(;;) System.out.println("xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"); } }', timeout=8)
    assert len(r.stdout) <= server.MAX_OUTPUT_BYTES
    assert "cut off" in r.stderr


def test_stdin_and_unicode():
    r = run('public class Main { public static void main(String[] a){ System.out.println(new java.util.Scanner(System.in).nextLine() + " \u2192 ok"); } }', stdin="x\n")
    assert r.stdout.strip() == "x \u2192 ok"


def _programs():
    data = json.loads((Path(server.__file__).parent / "content" / "programs.json").read_text(encoding="utf-8"))
    return [p for t in data["topics"] for p in t["programs"]]


@pytest.mark.parametrize("prog", _programs(), ids=lambda p: p["id"])
def test_reference_solution_passes_its_sample_tests(prog):
    for t in prog.get("sampleTests", []):
        r = run(prog["solution"], t["input"], timeout=10)
        assert r.outcome == "success", (prog["id"], r.compile_stderr or r.stderr)
        assert r.stdout.strip() == t["expected"].strip(), (prog["id"], t["label"])
    if prog.get("traceCode"):
        assert run(prog["traceCode"], timeout=10).outcome == "success", prog["id"]
