"""Add:
  - Strings: pangram, min-char, max-char
  - Sorting: quick sort, merge sort
Idempotent — running again overrides.
"""
import json
from pathlib import Path

CONTENT = Path("/app/backend/content/programs.json")


ARR_TRACE_HELPER = r"""    static void trace(int[] arr, int left, int right, String note) {
        StringBuilder sb = new StringBuilder("TRACE:{\"kind\":\"array\",\"arr\":[");
        for (int k = 0; k < arr.length; k++) { if (k > 0) sb.append(','); sb.append(arr[k]); }
        sb.append("],\"left\":").append(left).append(",\"right\":").append(right)
          .append(",\"note\":\"").append(note.replace("\"", "'")).append("\"}");
        System.out.println(sb);
    }
    static void trace(int[] arr, int i, String note) { trace(arr, i, -1, note); }
"""

STRING_TRACE_HELPER = r"""    static void trace(char[] chars, int left, int right, String note) {
        StringBuilder sb = new StringBuilder("TRACE:{\"kind\":\"string\",\"chars\":\"");
        for (char c : chars) { if (c == '\\' || c == '"') sb.append('\\'); sb.append(c); }
        sb.append("\",\"left\":").append(left).append(",\"right\":").append(right)
          .append(",\"note\":\"").append(note.replace("\"", "'")).append("\"}");
        System.out.println(sb);
    }
    static void trace(char[] chars, int pointer, String note) { trace(chars, pointer, -1, note); }
"""


def wrap(imports, helper, body):
    return f"{imports}public class Main {{\n{helper}{body}\n}}\n"


# ═══════════════════════════════════════════════════════════════════
# STRINGS
# ═══════════════════════════════════════════════════════════════════

STRING_PANGRAM = {
    "id": "string-pangram",
    "title": "Pangram Check",
    "difficulty": "Easy",
    "visualizer": {"type": "string-tiles", "traceMarker": "TRACE:"},
    "statement": (
        "A pangram is a sentence that contains every letter of the alphabet at least once "
        "(like 'The quick brown fox jumps over the lazy dog'). Return true if the given string "
        "is a pangram, false otherwise. Case does not matter; ignore anything that isn't a letter."
    ),
    "approach": (
        "Keep a boolean array of size 26 (one slot per letter). As you scan each character, "
        "mark its slot true. At the end, if every slot is true, it's a pangram."
    ),
    "stub": """public class Main {
    public static boolean isPangram(String s) {
        // TODO
        return false;
    }

    public static void main(String[] args) {
        System.out.println(isPangram("The quick brown fox jumps over the lazy dog"));
    }
}
""",
    "solution": wrap("", STRING_TRACE_HELPER, """
    public static boolean isPangram(String s) {
        boolean[] seen = new boolean[26];
        char[] chars = s.toCharArray();
        trace(chars, -1, -1, "Start: no letters seen yet (all 26 slots empty)");
        for (int i = 0; i < chars.length; i++) {
            char c = Character.toLowerCase(chars[i]);
            if (c >= 'a' && c <= 'z') {
                seen[c - 'a'] = true;
                int missing = 0;
                for (boolean b : seen) if (!b) missing++;
                trace(chars, i, -1,
                    "Mark '" + c + "' — still missing " + missing + " letters");
            } else {
                trace(chars, i, -1, "'" + chars[i] + "' is not a letter — skip");
            }
        }
        for (int k = 0; k < 26; k++) {
            if (!seen[k]) {
                trace(chars, -1, -1, "Missing letter '" + (char)('a' + k) + "' — not a pangram");
                return false;
            }
        }
        trace(chars, -1, -1, "All 26 letters found — it's a pangram!");
        return true;
    }

    public static void main(String[] args) {
        System.out.println(isPangram("The quick brown fox jumps over the lazy dog"));
    }"""),
    "walkthrough": [
        {"line": "boolean[] seen = new boolean[26];", "note": "One slot per letter, all start as false."},
        {"line": "char c = Character.toLowerCase(chars[i]);", "note": "Normalize to lowercase so case doesn't matter."},
        {"line": "if (c >= 'a' && c <= 'z')", "note": "Only real letters count — skip spaces, punctuation, digits."},
        {"line": "seen[c - 'a'] = true;", "note": "`'c' - 'a'` gives the letter's position (0..25)."},
        {"line": "for (boolean b : seen) if (!b) return false;", "note": "Any missing letter kills the pangram claim."},
    ],
    "complexity": {"time": "O(n + 26)", "space": "O(1)"},
    "bugs": [
        "Forgetting to lowercase — 'A' and 'a' would count as different letters.",
        "Not filtering out digits/punctuation — you'd try to index seen[c - 'a'] with a negative number.",
        "Using an int counter that stops at 26 is fine, but if you check that too early you might miss duplicates.",
    ],
    "sampleTests": [
        {"label": "Classic pangram", "input": "", "expected": "true"},
    ],
}

STRING_MIN_CHAR = {
    "id": "string-min-char",
    "title": "Smallest Character",
    "difficulty": "Easy",
    "visualizer": {"type": "string-tiles", "traceMarker": "TRACE:"},
    "statement": (
        "Return the smallest (earliest in the alphabet) character from a string. "
        "Ignore case: 'A' and 'a' are equal, and the answer should be lowercase.\n\n"
        "Example: 'DataStructure' → 'a'."
    ),
    "approach": (
        "Walk the string letter by letter. Keep a running 'best so far' pointer. Whenever the "
        "current letter is smaller than the best, replace the best."
    ),
    "stub": """public class Main {
    public static char smallest(String s) {
        // TODO
        return ' ';
    }

    public static void main(String[] args) {
        System.out.println(smallest("DataStructure"));
    }
}
""",
    "solution": wrap("", STRING_TRACE_HELPER, """
    public static char smallest(String s) {
        char[] chars = s.toLowerCase().toCharArray();
        int best = 0;
        trace(chars, best, -1, "Start: pretend index 0 ('" + chars[0] + "') is the smallest");
        for (int i = 1; i < chars.length; i++) {
            if (chars[i] < chars[best]) {
                best = i;
                trace(chars, best, i, "'" + chars[i] + "' is smaller — best pointer jumps to " + i);
            } else {
                trace(chars, best, i, "'" + chars[i] + "' is not smaller — best stays at " + best);
            }
        }
        trace(chars, best, -1, "Winner: '" + chars[best] + "' at index " + best);
        return chars[best];
    }

    public static void main(String[] args) {
        System.out.println(smallest("DataStructure"));
    }"""),
    "walkthrough": [
        {"line": "char[] chars = s.toLowerCase().toCharArray();", "note": "Normalize case so 'A' == 'a'."},
        {"line": "int best = 0;", "note": "Assume the very first letter is the smallest until proven wrong."},
        {"line": "if (chars[i] < chars[best]) best = i;", "note": "Only overwrite when we truly beat the current best."},
        {"line": "return chars[best];", "note": "After the loop, `best` points to the winner."},
    ],
    "complexity": {"time": "O(n)", "space": "O(n)"},
    "bugs": [
        "Skipping index 0 in the loop OR starting `best` at -1 causes an off-by-one.",
        "Comparing without lowercasing gives you the ASCII smallest, not the alphabetically smallest.",
        "For an empty string this would throw — remember to guard `s.isEmpty()` in production code.",
    ],
    "sampleTests": [
        {"label": "DataStructure", "input": "", "expected": "a"},
    ],
}

STRING_MAX_CHAR = {
    "id": "string-max-char",
    "title": "Largest Character",
    "difficulty": "Easy",
    "visualizer": {"type": "string-tiles", "traceMarker": "TRACE:"},
    "statement": (
        "Return the largest (latest in the alphabet) character from a string. "
        "Ignore case; the answer should be lowercase.\n\n"
        "Example: 'hello world' → 'w'."
    ),
    "approach": (
        "Same pattern as smallest, but flip the comparison. Track the biggest letter seen so far."
    ),
    "stub": """public class Main {
    public static char largest(String s) {
        // TODO
        return ' ';
    }

    public static void main(String[] args) {
        System.out.println(largest("hello world"));
    }
}
""",
    "solution": wrap("", STRING_TRACE_HELPER, """
    public static char largest(String s) {
        char[] chars = s.toLowerCase().toCharArray();
        int best = 0;
        trace(chars, best, -1, "Start: pretend index 0 ('" + chars[0] + "') is the biggest");
        for (int i = 1; i < chars.length; i++) {
            if (chars[i] > chars[best]) {
                best = i;
                trace(chars, best, i, "'" + chars[i] + "' beats the current best — jump pointer to " + i);
            } else {
                trace(chars, best, i, "'" + chars[i] + "' is not bigger — pointer stays at " + best);
            }
        }
        trace(chars, best, -1, "Winner: '" + chars[best] + "'");
        return chars[best];
    }

    public static void main(String[] args) {
        System.out.println(largest("hello world"));
    }"""),
    "walkthrough": [
        {"line": "char[] chars = s.toLowerCase().toCharArray();", "note": "So uppercase letters don't get an ASCII head start over lowercase."},
        {"line": "if (chars[i] > chars[best]) best = i;", "note": "Symmetric with the smallest problem — only the operator flips."},
        {"line": "return chars[best];", "note": "The pointer holds the answer at the end."},
    ],
    "complexity": {"time": "O(n)", "space": "O(n)"},
    "bugs": [
        "Comparing without lowercasing means 'Z' (ASCII 90) < 'a' (ASCII 97) — 'a' would incorrectly win.",
        "Spaces (' ', ASCII 32) are smaller than every letter, so they never affect the max — but they would affect the min unless you filter them out.",
    ],
    "sampleTests": [
        {"label": "hello world", "input": "", "expected": "w"},
    ],
}


# ═══════════════════════════════════════════════════════════════════
# SORTING
# ═══════════════════════════════════════════════════════════════════

SORT_QUICK = {
    "id": "sort-quicksort",
    "title": "Quick Sort",
    "difficulty": "Medium",
    "visualizer": {"type": "array-boxes", "traceMarker": "TRACE:"},
    "statement": (
        "Sort an array of integers ascending using the quicksort algorithm. "
        "Quicksort works by choosing a 'pivot', partitioning the array so smaller values sit to the "
        "left and bigger values to the right, then recursing on each half.\n\n"
        "Example: [7, 2, 9, 4, 1, 5] → [1, 2, 4, 5, 7, 9]."
    ),
    "approach": (
        "Pick the rightmost element as the pivot. Walk a partition pointer `i` through the range. "
        "For every element smaller than the pivot, swap it into position i and advance i. Finally "
        "swap the pivot into slot i. Recurse on the left half [lo, i-1] and right half [i+1, hi]."
    ),
    "stub": """import java.util.Arrays;

public class Main {
    public static void quicksort(int[] arr, int lo, int hi) {
        // TODO
    }

    public static void main(String[] args) {
        int[] arr = {7, 2, 9, 4, 1, 5};
        quicksort(arr, 0, arr.length - 1);
        System.out.println(Arrays.toString(arr));
    }
}
""",
    "solution": wrap("import java.util.Arrays;\n\n", ARR_TRACE_HELPER, """
    public static void quicksort(int[] arr, int lo, int hi) {
        if (lo >= hi) return;
        int pivot = arr[hi];
        int i = lo;
        trace(arr, lo, hi, "Sorting slice [" + lo + ", " + hi + "]. Pivot = " + pivot);
        for (int j = lo; j < hi; j++) {
            if (arr[j] < pivot) {
                int t = arr[i]; arr[i] = arr[j]; arr[j] = t;
                trace(arr, i, j, "arr[" + j + "]=" + arr[i] + " < pivot — swap into slot " + i);
                i++;
            } else {
                trace(arr, i, j, "arr[" + j + "]=" + arr[j] + " >= pivot — leave it");
            }
        }
        int t = arr[i]; arr[i] = arr[hi]; arr[hi] = t;
        trace(arr, i, hi, "Drop pivot into its final home: slot " + i);
        quicksort(arr, lo, i - 1);
        quicksort(arr, i + 1, hi);
    }

    public static void main(String[] args) {
        int[] arr = {7, 2, 9, 4, 1, 5};
        quicksort(arr, 0, arr.length - 1);
        System.out.println(Arrays.toString(arr));
    }"""),
    "walkthrough": [
        {"line": "if (lo >= hi) return;", "note": "A slice of size 0 or 1 is already sorted."},
        {"line": "int pivot = arr[hi];", "note": "Simple choice — take the last element as the pivot."},
        {"line": "if (arr[j] < pivot)", "note": "Anything smaller than the pivot belongs on the left."},
        {"line": "swap(arr, i, j); i++;", "note": "Shove the smaller value into the next free left-slot."},
        {"line": "swap(arr, i, hi);", "note": "Now every arr[..i-1] < pivot and arr[i+1..] >= pivot. Put the pivot at slot i."},
        {"line": "quicksort(arr, lo, i - 1); quicksort(arr, i + 1, hi);", "note": "Recurse on the two halves. The pivot itself is done."},
    ],
    "complexity": {"time": "O(n log n) average · O(n²) worst", "space": "O(log n) recursion stack"},
    "bugs": [
        "Choosing a pivot that always lands at an extreme (e.g., first element on an already-sorted array) drops you into the O(n²) worst case. Random pivots or median-of-three fix that.",
        "Off-by-one on the recursive calls — write [lo, i-1] and [i+1, hi], not [lo, i] and [i, hi], or you'll infinite-loop on the pivot.",
        "Forgetting `if (lo >= hi) return;` blows the stack.",
    ],
    "sampleTests": [
        {"label": "6 elements", "input": "", "expected": "[1, 2, 4, 5, 7, 9]"},
    ],
}

SORT_MERGE = {
    "id": "sort-mergesort",
    "title": "Merge Sort",
    "difficulty": "Medium",
    "visualizer": {"type": "array-boxes", "traceMarker": "TRACE:"},
    "statement": (
        "Sort an array of integers ascending using the merge sort algorithm. "
        "Merge sort recursively splits the array in half until each piece has one element (trivially "
        "sorted), then merges the pieces back together in order.\n\n"
        "Example: [5, 1, 4, 2, 8] → [1, 2, 4, 5, 8]."
    ),
    "approach": (
        "Recursion: `sort(arr, lo, hi)` splits at `mid = (lo + hi) / 2`, sorts both halves, then "
        "merges them by walking two pointers and picking the smaller front value each time."
    ),
    "stub": """import java.util.Arrays;

public class Main {
    public static void mergesort(int[] arr, int lo, int hi) {
        // TODO
    }

    public static void main(String[] args) {
        int[] arr = {5, 1, 4, 2, 8};
        mergesort(arr, 0, arr.length - 1);
        System.out.println(Arrays.toString(arr));
    }
}
""",
    "solution": wrap("import java.util.Arrays;\n\n", ARR_TRACE_HELPER, """
    static void merge(int[] arr, int lo, int mid, int hi) {
        int[] tmp = new int[hi - lo + 1];
        int i = lo, j = mid + 1, k = 0;
        while (i <= mid && j <= hi) {
            if (arr[i] <= arr[j]) {
                tmp[k++] = arr[i++];
            } else {
                tmp[k++] = arr[j++];
            }
        }
        while (i <= mid) tmp[k++] = arr[i++];
        while (j <= hi) tmp[k++] = arr[j++];
        for (int m = 0; m < tmp.length; m++) arr[lo + m] = tmp[m];
        trace(arr, lo, hi, "Merged [" + lo + ", " + mid + "] with [" + (mid + 1) + ", " + hi + "]");
    }

    public static void mergesort(int[] arr, int lo, int hi) {
        if (lo >= hi) return;
        int mid = (lo + hi) / 2;
        trace(arr, lo, hi, "Split [" + lo + ", " + hi + "] into two halves at " + mid);
        mergesort(arr, lo, mid);
        mergesort(arr, mid + 1, hi);
        merge(arr, lo, mid, hi);
    }

    public static void main(String[] args) {
        int[] arr = {5, 1, 4, 2, 8};
        mergesort(arr, 0, arr.length - 1);
        System.out.println(Arrays.toString(arr));
    }"""),
    "walkthrough": [
        {"line": "int mid = (lo + hi) / 2;", "note": "Divide-and-conquer: split the range in two."},
        {"line": "mergesort(arr, lo, mid); mergesort(arr, mid + 1, hi);", "note": "Recurse on each half — they come back sorted."},
        {"line": "merge(arr, lo, mid, hi);", "note": "Combine two sorted halves into one sorted whole."},
        {"line": "if (arr[i] <= arr[j])", "note": "`<=` keeps the sort stable — equal values from the left half stay first."},
        {"line": "for (int m = 0; m < tmp.length; m++) arr[lo + m] = tmp[m];", "note": "Copy the merged buffer back over the original slice."},
    ],
    "complexity": {"time": "O(n log n)", "space": "O(n)"},
    "bugs": [
        "Off-by-one on `mid` — for the range [lo, hi], the two halves are [lo, mid] and [mid+1, hi], not [lo, mid-1] and [mid, hi].",
        "Reusing the same tmp buffer across recursive calls without care causes chaos — safest to allocate one per merge.",
        "Copying back only part of tmp because you stopped when one half ran out leaves the tail unmerged.",
    ],
    "sampleTests": [
        {"label": "5 elements", "input": "", "expected": "[1, 2, 4, 5, 8]"},
    ],
}


def main():
    data = json.loads(CONTENT.read_text())

    strings_topic = next(t for t in data["topics"] if t["id"] == "strings")
    sorting_topic = next(t for t in data["topics"] if t["id"] == "sorting")

    def upsert(topic, new_prog):
        existing_ids = [p["id"] for p in topic["programs"]]
        if new_prog["id"] in existing_ids:
            topic["programs"] = [
                (new_prog if p["id"] == new_prog["id"] else p) for p in topic["programs"]
            ]
            return "replaced"
        else:
            topic["programs"].append(new_prog)
            return "added"

    for np in (STRING_PANGRAM, STRING_MIN_CHAR, STRING_MAX_CHAR):
        r = upsert(strings_topic, np)
        print(f"strings: {np['id']} → {r}")
    for np in (SORT_QUICK, SORT_MERGE):
        r = upsert(sorting_topic, np)
        print(f"sorting: {np['id']} → {r}")

    CONTENT.write_text(json.dumps(data, indent=2))
    total = sum(len(t["programs"]) for t in data["topics"])
    print(f"Total programs now: {total}")


if __name__ == "__main__":
    main()
