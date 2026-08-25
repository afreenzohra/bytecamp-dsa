"""Layer HashMap visualizer tracers onto the 3 Hashing programs.

Uses a shared Java helper that maps each entry to a bucket by `abs(hash) % 10`,
matching the 5×2 cubbyhole grid in the frontend.
"""
import json
from pathlib import Path

CONTENT = Path("/app/backend/content/programs.json")


HASH_TRACE_HELPER_CHAR = r"""    static void traceMap(java.util.Map<Character, Integer> map, int active, String op, String note) {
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

HASH_TRACE_HELPER_INT = r"""    static void traceMap(java.util.Map<Integer, Integer> map, int active, String op, String note) {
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


HASH_FREQUENCY = f"""import java.util.*;

public class Main {{
{HASH_TRACE_HELPER_CHAR}
    public static void printFrequencies(String s) {{
        Map<Character, Integer> counts = new LinkedHashMap<>();
        traceMap(counts, -1, "start", "Start with an empty wall of cubbies (10 buckets, indexed by letter % 10)");
        for (int i = 0; i < s.length(); i++) {{
            char c = s.charAt(i);
            int bucket = hashBucket(c);
            counts.put(c, counts.getOrDefault(c, 0) + 1);
            traceMap(counts, bucket, "put",
                "Letter '" + c + "' lands in cubby #" + bucket + " (count now " + counts.get(c) + ")");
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
{HASH_TRACE_HELPER_INT}
    public static int[] twoSum(int[] arr, int target) {{
        Map<Integer, Integer> seen = new LinkedHashMap<>();
        traceMap(seen, -1, "start", "Start empty; we'll remember every value we've seen so far");
        for (int i = 0; i < arr.length; i++) {{
            int need = target - arr[i];
            int lookupBucket = hashBucket(need);
            if (seen.containsKey(need)) {{
                traceMap(seen, lookupBucket, "hit",
                    "Cubby #" + lookupBucket + " already has key " + need + " -> pair found: indices " + seen.get(need) + " and " + i);
                return new int[]{{seen.get(need), i}};
            }}
            traceMap(seen, lookupBucket, "miss",
                "Looking for " + need + " in cubby #" + lookupBucket + " — nothing there yet");
            int putBucket = hashBucket(arr[i]);
            seen.put(arr[i], i);
            traceMap(seen, putBucket, "put",
                "Drop key " + arr[i] + " (index " + i + ") into cubby #" + putBucket);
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


HASH_FIRST_NON_REPEATING = f"""import java.util.*;

public class Main {{
{HASH_TRACE_HELPER_CHAR}
    public static char firstUnique(String s) {{
        Map<Character, Integer> counts = new LinkedHashMap<>();
        for (int i = 0; i < s.length(); i++) {{
            char c = s.charAt(i);
            counts.put(c, counts.getOrDefault(c, 0) + 1);
            traceMap(counts, hashBucket(c), "put",
                "Bump count for '" + c + "' in cubby #" + hashBucket(c) + " (count now " + counts.get(c) + ")");
        }}
        for (int i = 0; i < s.length(); i++) {{
            char c = s.charAt(i);
            traceMap(counts, hashBucket(c), "get",
                "Peek at cubby #" + hashBucket(c) + " for '" + c + "' — count = " + counts.get(c));
            if (counts.get(c) == 1) {{
                traceMap(counts, hashBucket(c), "hit",
                    "'" + c + "' has count 1 — that's the first unique letter");
                return c;
            }}
        }}
        traceMap(counts, -1, "done", "No unique letter found");
        return '_';
    }}

    public static void main(String[] args) {{
        System.out.println(firstUnique("aabbcdd"));
    }}
}}
"""


UPDATES = {
    "hash-frequency": {
        "visualizer": {"type": "hash-cubbies", "traceMarker": "TRACE:"},
        "sampleTests": [
            {"label": "banana", "input": "", "expected": "b=1\na=3\nn=2"}
        ],
        "solution": HASH_FREQUENCY,
    },
    "hash-two-sum": {
        "visualizer": {"type": "hash-cubbies", "traceMarker": "TRACE:"},
        "sampleTests": [
            {"label": "target 9", "input": "", "expected": "[0, 1]"}
        ],
        "solution": HASH_TWO_SUM,
    },
    "hash-first-non-repeating": {
        "visualizer": {"type": "hash-cubbies", "traceMarker": "TRACE:"},
        "sampleTests": [
            {"label": "aabbcdd", "input": "", "expected": "c"}
        ],
        "solution": HASH_FIRST_NON_REPEATING,
    },
}


def main():
    data = json.loads(CONTENT.read_text())
    updated = 0
    for topic in data["topics"]:
        for prog in topic["programs"]:
            if prog["id"] in UPDATES:
                for k, v in UPDATES[prog["id"]].items():
                    prog[k] = v
                updated += 1
    CONTENT.write_text(json.dumps(data, indent=2))
    print(f"Updated {updated} hashing programs.")


if __name__ == "__main__":
    main()
