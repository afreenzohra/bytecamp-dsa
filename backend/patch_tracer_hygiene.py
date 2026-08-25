"""Patch three solutions so the visible (stripped) code stays clean:

1. array-merge-sorted: move inline trace() calls out of the one-line drain loops.
2. hash-frequency & hash-two-sum: inline hashBucket(...) INSIDE traceMap(...) instead
   of assigning it to a variable that becomes dead code after stripping.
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

HASH_HELPER_CHAR = r"""    static void traceMap(java.util.Map<Character, Integer> map, int active, String op, String note) {
        java.util.List<java.util.List<String>> buckets = new java.util.ArrayList<>();
        for (int i = 0; i < 10; i++) buckets.add(new java.util.ArrayList<>());
        for (java.util.Map.Entry<Character, Integer> e : map.entrySet()) {
            int b = ((int) e.getKey()) % 10;
            if (b < 0) b += 10;
            buckets.get(b).add("{\"k\":\"" + e.getKey() + "\",\"v\":" + e.getValue() + "}");
        }
        StringBuilder sb = new StringBuilder("TRACE:{\"kind\":\"hashmap\",\"buckets\":[");
        for (int i = 0; i < 10; i++) {
            if (i > 0) sb.append(',');
            sb.append('[').append(String.join(",", buckets.get(i))).append(']');
        }
        sb.append("],\"active\":").append(active).append(",\"op\":\"").append(op)
          .append("\",\"note\":\"").append(note.replace("\"", "'")).append("\"}");
        System.out.println(sb);
    }
    static int hashBucket(char c) { int b = ((int) c) % 10; return b < 0 ? b + 10 : b; }
"""

HASH_HELPER_INT = r"""    static void traceMap(java.util.Map<Integer, Integer> map, int active, String op, String note) {
        java.util.List<java.util.List<String>> buckets = new java.util.ArrayList<>();
        for (int i = 0; i < 10; i++) buckets.add(new java.util.ArrayList<>());
        for (java.util.Map.Entry<Integer, Integer> e : map.entrySet()) {
            int b = e.getKey() % 10;
            if (b < 0) b += 10;
            buckets.get(b).add("{\"k\":" + e.getKey() + ",\"v\":" + e.getValue() + "}");
        }
        StringBuilder sb = new StringBuilder("TRACE:{\"kind\":\"hashmap\",\"buckets\":[");
        for (int i = 0; i < 10; i++) {
            if (i > 0) sb.append(',');
            sb.append('[').append(String.join(",", buckets.get(i))).append(']');
        }
        sb.append("],\"active\":").append(active).append(",\"op\":\"").append(op)
          .append("\",\"note\":\"").append(note.replace("\"", "'")).append("\"}");
        System.out.println(sb);
    }
    static int hashBucket(int k) { int b = k % 10; return b < 0 ? b + 10 : b; }
"""

MERGE_SOLUTION = f"""public class Main {{
{ARR_TRACE_HELPER}
    public static int[] merge(int[] a, int[] b) {{
        int[] out = new int[a.length + b.length];
        int i = 0, j = 0, k = 0;
        trace(out, k, -1, "Start with an empty output; i=0, j=0");
        while (i < a.length && j < b.length) {{
            if (a[i] <= b[j]) {{
                out[k] = a[i];
                trace(out, k, -1, "Take a[" + i + "]=" + a[i] + " -> out[" + k + "]");
                i++;
            }} else {{
                out[k] = b[j];
                trace(out, k, -1, "Take b[" + j + "]=" + b[j] + " -> out[" + k + "]");
                j++;
            }}
            k++;
        }}
        while (i < a.length) {{
            out[k] = a[i];
            trace(out, k, -1, "Drain remaining from a");
            k++;
            i++;
        }}
        while (j < b.length) {{
            out[k] = b[j];
            trace(out, k, -1, "Drain remaining from b");
            k++;
            j++;
        }}
        return out;
    }}

    public static void main(String[] args) {{
        int[] a = {{1, 4, 7}};
        int[] b = {{2, 3, 8}};
        System.out.println(java.util.Arrays.toString(merge(a, b)));
    }}
}}
"""

HASH_FREQUENCY = f"""import java.util.*;

public class Main {{
{HASH_HELPER_CHAR}
    public static void printFrequencies(String s) {{
        Map<Character, Integer> counts = new LinkedHashMap<>();
        traceMap(counts, -1, "start", "Start with an empty wall of cubbies (10 buckets, indexed by letter % 10)");
        for (int i = 0; i < s.length(); i++) {{
            char c = s.charAt(i);
            counts.put(c, counts.getOrDefault(c, 0) + 1);
            traceMap(counts, hashBucket(c), "put",
                "Letter '" + c + "' lands in cubby #" + hashBucket(c) + " (count now " + counts.get(c) + ")");
        }}
        for (Map.Entry<Character, Integer> e : counts.entrySet()) {{
            System.out.println(e.getKey() + "=" + e.getValue());
        }}
    }}

    public static void main(String[] args) {{
        printFrequencies("banana");
    }}
}}
"""

HASH_TWO_SUM = f"""import java.util.*;

public class Main {{
{HASH_HELPER_INT}
    public static int[] twoSum(int[] arr, int target) {{
        Map<Integer, Integer> seen = new LinkedHashMap<>();
        traceMap(seen, -1, "start", "Start empty; we'll remember every value we've seen so far");
        for (int i = 0; i < arr.length; i++) {{
            int need = target - arr[i];
            if (seen.containsKey(need)) {{
                traceMap(seen, hashBucket(need), "hit",
                    "Cubby #" + hashBucket(need) + " already has key " + need + " -> pair found: indices " + seen.get(need) + " and " + i);
                return new int[]{{seen.get(need), i}};
            }}
            traceMap(seen, hashBucket(need), "miss",
                "Looking for " + need + " in cubby #" + hashBucket(need) + " - nothing there yet");
            seen.put(arr[i], i);
            traceMap(seen, hashBucket(arr[i]), "put",
                "Drop key " + arr[i] + " (index " + i + ") into cubby #" + hashBucket(arr[i]));
        }}
        traceMap(seen, -1, "done", "Walked the whole array; no valid pair sums to " + target);
        return new int[]{{-1, -1}};
    }}

    public static void main(String[] args) {{
        int[] arr = {{2, 7, 11, 15}};
        System.out.println(Arrays.toString(twoSum(arr, 9)));
    }}
}}
"""


def main():
    d = json.loads(CONTENT.read_text())
    patches = {
        "array-merge-sorted": MERGE_SOLUTION,
        "hash-frequency": HASH_FREQUENCY,
        "hash-two-sum": HASH_TWO_SUM,
    }
    updated = 0
    for topic in d["topics"]:
        for p in topic["programs"]:
            if p["id"] in patches:
                p["solution"] = patches[p["id"]]
                updated += 1
    CONTENT.write_text(json.dumps(d, indent=2))
    print(f"Patched {updated} solutions.")


if __name__ == "__main__":
    main()
