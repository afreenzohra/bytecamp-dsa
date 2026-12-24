"""One-off repair of content/programs.json (truncated solutions, mismatched method names).
Kept for history; safe to re-run (idempotent)."""
import json, re
from pathlib import Path

PATH = Path(__file__).parent / "content" / "programs.json"
data = json.loads(PATH.read_text(encoding="utf-8"))
P = {p["id"]: p for t in data["topics"] for p in t["programs"]}

def fill(stub, body, name_from=None, name_to=None):
    """Take the stub's main() as-is and swap the TODO method for a real body."""
    code = stub
    if name_from:
        code = code.replace(name_from, name_to)
    code = re.sub(r"(public static [^\n]*\{\n)(?:[^\n]*\n)*?(    \}\n\n    public static void main)",
                  lambda m: m.group(1) + body + m.group(2), code, count=1)
    return code

BODIES = {
 "string-palindrome": "        int i = 0, j = s.length() - 1;\n        while (i < j) {\n            if (s.charAt(i++) != s.charAt(j--)) return false;\n        }\n        return true;\n",
 "string-reverse": "        StringBuilder sb = new StringBuilder();\n        for (int i = s.length() - 1; i >= 0; i--) sb.append(s.charAt(i));\n        return sb.toString();\n",
 "string-anagram": "        if (a.length() != b.length()) return false;\n        int[] counts = new int[256];\n        for (int i = 0; i < a.length(); i++) {\n            counts[a.charAt(i) & 0xFF]++;\n            counts[b.charAt(i) & 0xFF]--;\n        }\n        for (int c : counts) if (c != 0) return false;\n        return true;\n",
 "string-vowels": "        int v = 0, c = 0;\n        for (char ch : s.toLowerCase().toCharArray()) {\n            if (\"aeiou\".indexOf(ch) >= 0) v++;\n            else if (Character.isLetter(ch)) c++;\n        }\n        return new int[]{v, c};\n",
 "string-compression": "        StringBuilder sb = new StringBuilder();\n        int i = 0;\n        while (i < s.length()) {\n            int j = i;\n            while (j < s.length() && s.charAt(j) == s.charAt(i)) j++;\n            sb.append(s.charAt(i)).append(j - i);\n            i = j;\n        }\n        return sb.toString();\n",
 "string-pangram": "        boolean[] seen = new boolean[26];\n        int count = 0;\n        for (char ch : s.toLowerCase().toCharArray()) {\n            if (ch >= 'a' && ch <= 'z' && !seen[ch - 'a']) {\n                seen[ch - 'a'] = true;\n                count++;\n            }\n        }\n        return count == 26;\n",
 "string-min-char": "        char best = 'z';\n        for (char ch : s.toLowerCase().toCharArray()) {\n            if (Character.isLetter(ch) && ch < best) best = ch;\n        }\n        return best;\n",
 "string-max-char": "        char best = 'a';\n        for (char ch : s.toLowerCase().toCharArray()) {\n            if (Character.isLetter(ch) && ch > best) best = ch;\n        }\n        return best;\n",
}

# stubs that define a different method name than main() calls
for pid, old, new in (("string-min-char", "char smallest(", "char smallestChar("),
                      ("string-max-char", "char largest(", "char largestChar(")):
    for key in ("stub", "traceCode"):
        if P[pid].get(key):
            P[pid][key] = P[pid][key].replace(old, new)

# trace version defines count() but main calls countVowelsConsonants()
P["string-vowels"]["traceCode"] = P["string-vowels"]["traceCode"].replace(
    "public static int[] count(String s)", "public static int[] countVowelsConsonants(String s)")

for pid, body in BODIES.items():
    p = P[pid]
    if len(p["solution"]) < 60:  # only repair truncated ones
        p["solution"] = fill(p["stub"], body)

# mergesort: main() called mergesort(arr) but the method takes (arr, lo, hi)
for key in ("stub", "solution", "traceCode"):
    if P["sort-mergesort"].get(key):
        P["sort-mergesort"][key] = P["sort-mergesort"][key].replace(
            "mergesort(arr); StringBuilder", "mergesort(arr, 0, arr.length - 1); StringBuilder")

PATH.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print("repaired")

# --- second pass: sample-test expectations that didn't match the printAll() format ---
data = json.loads(PATH.read_text(encoding="utf-8"))
P = {p["id"]: p for t in data["topics"] for p in t["programs"]}
for pid, label, exp in (("ll-insert-end", "sample", "1 -> 2 -> 3 -> 99"),
                        ("ll-delete-value", "del 3", "1 -> 2 -> 4"),
                        ("ll-reverse", "sample", "4 -> 3 -> 2 -> 1")):
    for t in P[pid]["sampleTests"]:
        if t["label"] == label:
            t["expected"] = exp
PATH.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
