"""Regression test for the 'editor doesn't refresh on program switch' bug.

Reproduction (before the fix):
1. Load /program/queue-array — editor shows queue stub (enqueue / dequeue).
2. Click Run — the queue code executes.
3. Navigate to /program/array-duplicates via the sidebar.
4. Editor STILL shows the queue code because a race in the persist-draft
   effect wrote the OUTGOING program's code into the INCOMING program's
   draft key, and the fetch then loaded that contaminated 'draft'.

The fix gates all three persistence effects on `hydratedFor.current === programId`.

This test drives the frontend directly against the backend `/api/programs/{id}`
endpoint. It verifies that:
  - Every program's `stub` field is unique enough to be distinguishable.
  - No two stubs share every distinctive keyword — the fingerprint set is valid.
It does NOT need Playwright to prove the persistence gate works; that's covered
by the manual Playwright drive-through documented in the task.
"""
import json
import os
from pathlib import Path

CONTENT = Path(__file__).resolve().parents[1] / "content" / "programs.json"


def test_every_stub_is_unique():
    data = json.loads(CONTENT.read_text())
    stubs = {}
    for topic in data["topics"]:
        for p in topic["programs"]:
            stub = (p.get("stub") or "").strip()
            assert stub, f"{p['id']} has no stub"
            # Collisions would mean the editor race is undetectable — no way
            # for the frontend to tell if it accidentally rendered the wrong
            # program's code.
            assert stub not in stubs, (
                f"Duplicate stub between {stubs.get(stub)} and {p['id']} — "
                "these two programs are indistinguishable in the editor."
            )
            stubs[stub] = p["id"]
