"""One-shot builder that layers Phase 2 changes onto /app/backend/content/programs.json.

Idempotent — running again just overrides the same fields.
"""
import json
import sys
from pathlib import Path

CONTENT = Path("/app/backend/content/programs.json")


# ────────────────────────────────────────────────────────────────────────────
# Java trace helpers reused across many programs (kept minimal & readable)
# ────────────────────────────────────────────────────────────────────────────

ARR_TRACE_HELPER = """    static void trace(int[] arr, int left, int right, String note) {
        StringBuilder sb = new StringBuilder("TRACE:{\\"kind\\":\\"array\\",\\"arr\\":[");
        for (int k = 0; k < arr.length; k++) { if (k > 0) sb.append(','); sb.append(arr[k]); }
        sb.append("],\\"left\\":").append(left).append(",\\"right\\":").append(right)
          .append(",\\"note\\":\\"").append(note.replace("\\"", "'")).append("\\"}");
        System.out.println(sb);
    }
    static void trace(int[] arr, int i, String note) { trace(arr, i, -1, note); }
"""

STRING_TRACE_HELPER = """    static void trace(char[] chars, int left, int right, String note) {
        StringBuilder sb = new StringBuilder("TRACE:{\\"kind\\":\\"string\\",\\"chars\\":\\"");
        for (char c : chars) { if (c == '\\\\' || c == '"') sb.append('\\\\'); sb.append(c); }
        sb.append("\\",\\"left\\":").append(left).append(",\\"right\\":").append(right)
          .append(",\\"note\\":\\"").append(note.replace("\\"", "'")).append("\\"}");
        System.out.println(sb);
    }
    static void trace(char[] chars, int pointer, String note) { trace(chars, pointer, -1, note); }
"""

STACK_TRACE_HELPER = """    static void traceStack(java.util.List<Integer> stack, String op, String note) {
        StringBuilder sb = new StringBuilder("TRACE:{\\"kind\\":\\"stack\\",\\"stack\\":[");
        for (int k = 0; k < stack.size(); k++) { if (k > 0) sb.append(','); sb.append(stack.get(k)); }
        sb.append("],\\"op\\":\\"").append(op).append("\\",\\"note\\":\\"")
          .append(note.replace("\\"", "'")).append("\\"}");
        System.out.println(sb);
    }
"""

QUEUE_TRACE_HELPER = """    static void traceQueue(java.util.List<Integer> q, String op, String note) {
        StringBuilder sb = new StringBuilder("TRACE:{\\"kind\\":\\"queue\\",\\"queue\\":[");
        for (int k = 0; k < q.size(); k++) { if (k > 0) sb.append(','); sb.append(q.get(k)); }
        sb.append("],\\"op\\":\\"").append(op).append("\\",\\"note\\":\\"")
          .append(note.replace("\\"", "'")).append("\\"}");
        System.out.println(sb);
    }
"""


# ────────────────────────────────────────────────────────────────────────────
# Updates: keyed by program id → { field: value }.
# We replace fields wholesale for each listed program.
# ────────────────────────────────────────────────────────────────────────────


def wrap_solution(imports: str, helper: str, body: str) -> str:
    return f"""{imports}public class Main {{
{helper}{body}
}}
"""


UPDATES = {
    # ─── existing arrays: finish the two remaining tracers ────────────────
    "array-second-largest": {
        "visualizer": {"type": "array-boxes", "traceMarker": "TRACE:"},
        "sampleTests": [
            {"label": "Distinct numbers", "input": "", "expected": "second largest = 8"},
        ],
        "solution": wrap_solution(
            "",
            ARR_TRACE_HELPER,
            """
    public static int secondLargest(int[] arr) {
        int largest = Integer.MIN_VALUE, second = Integer.MIN_VALUE;
        trace(arr, -1, "Start: no candidates seen yet");
        for (int i = 0; i < arr.length; i++) {
            if (arr[i] > largest) {
                second = largest;
                largest = arr[i];
            } else if (arr[i] > second && arr[i] != largest) {
                second = arr[i];
            }
            trace(arr, i, "At index " + i + ": largest=" + largest + ", second=" + second);
        }
        return second;
    }

    public static void main(String[] args) {
        int[] arr = {5, 2, 8, 1, 9, 3, 8};
        System.out.println("second largest = " + secondLargest(arr));
    }""",
        ),
    },
    "array-duplicates": {
        "visualizer": {"type": "array-boxes", "traceMarker": "TRACE:"},
        "sampleTests": [
            {"label": "Two duplicates", "input": "", "expected": "duplicates: [2, 4]"},
        ],
        "solution": wrap_solution(
            "import java.util.*;\n\n",
            ARR_TRACE_HELPER,
            """
    public static List<Integer> findDuplicates(int[] arr) {
        Set<Integer> seen = new HashSet<>();
        List<Integer> dups = new ArrayList<>();
        for (int i = 0; i < arr.length; i++) {
            if (!seen.add(arr[i])) dups.add(arr[i]);
            trace(arr, i, "Looking at index " + i + " (value " + arr[i] + "); seen so far = " + seen);
        }
        return dups;
    }

    public static void main(String[] args) {
        int[] arr = {1, 2, 3, 2, 4, 5, 4};
        System.out.println("duplicates: " + findDuplicates(arr));
    }""",
        ),
    },

    # ─── existing arrays with tracers: add sample tests only ─────────────
    "array-max-min": {
        "sampleTests": [
            {"label": "Mixed", "input": "", "expected": "max = 9, min = 1"},
        ],
    },
    "array-reverse": {
        "sampleTests": [
            {"label": "Odd length", "input": "", "expected": "[5, 4, 3, 2, 1]"},
        ],
    },
    "array-rotate": {
        "sampleTests": [
            {"label": "k = 2", "input": "", "expected": "[6, 7, 1, 2, 3, 4, 5]"},
        ],
    },

    # ─── strings: add tracers + viz meta + sample tests ────────────────────
    "string-reverse": {
        "visualizer": {"type": "string-tiles", "traceMarker": "TRACE:"},
        "sampleTests": [{"label": "Word", "input": "", "expected": "olleh"}],
        "solution": wrap_solution(
            "",
            STRING_TRACE_HELPER,
            """
    public static String reverse(String s) {
        char[] chars = s.toCharArray();
        int left = 0, right = chars.length - 1;
        trace(chars, left, right, "Start: two pointers at the ends");
        while (left < right) {
            char t = chars[left];
            chars[left] = chars[right];
            chars[right] = t;
            trace(chars, left, right, "Swapped " + chars[right] + " and " + chars[left]);
            left++; right--;
            if (left < right) trace(chars, left, right, "Move both pointers inward");
        }
        trace(chars, -1, -1, "Pointers met; the string is fully reversed");
        return new String(chars);
    }

    public static void main(String[] args) {
        System.out.println(reverse("hello"));
    }""",
        ),
    },
    "string-palindrome": {
        "visualizer": {"type": "string-tiles", "traceMarker": "TRACE:"},
        "sampleTests": [{"label": "Palindrome", "input": "", "expected": "racecar → true"}],
        "solution": wrap_solution(
            "",
            STRING_TRACE_HELPER,
            """
    public static boolean isPalindrome(String s) {
        char[] chars = s.toCharArray();
        int left = 0, right = chars.length - 1;
        trace(chars, left, right, "Start: look at first and last letter");
        while (left < right) {
            if (chars[left] != chars[right]) {
                trace(chars, left, right, "Letters '" + chars[left] + "' and '" + chars[right] + "' differ — not a palindrome");
                return false;
            }
            trace(chars, left, right, "Letters match; move both pointers inward");
            left++; right--;
        }
        trace(chars, -1, -1, "All matching pairs — it is a palindrome!");
        return true;
    }

    public static void main(String[] args) {
        String s = "racecar";
        System.out.println(s + " → " + isPalindrome(s));
    }""",
        ),
    },
    "string-anagram": {
        "visualizer": {"type": "string-tiles", "traceMarker": "TRACE:"},
        "sampleTests": [{"label": "Anagram", "input": "", "expected": "listen ↔ silent → true"}],
        "solution": wrap_solution(
            "import java.util.Arrays;\n\n",
            STRING_TRACE_HELPER,
            """
    public static boolean isAnagram(String a, String b) {
        if (a.length() != b.length()) return false;
        char[] x = a.toCharArray();
        char[] y = b.toCharArray();
        trace(x, -1, -1, "Sort the first string's letters");
        Arrays.sort(x);
        trace(x, -1, -1, "First string sorted");
        trace(y, -1, -1, "Sort the second string's letters");
        Arrays.sort(y);
        trace(y, -1, -1, "Second string sorted");
        boolean equal = Arrays.equals(x, y);
        trace(x, -1, -1, equal ? "Both sorted strings match — anagram!" : "Sorted strings differ — not an anagram");
        return equal;
    }

    public static void main(String[] args) {
        String a = "listen", b = "silent";
        System.out.println(a + " ↔ " + b + " → " + isAnagram(a, b));
    }""",
        ),
    },
    "string-vowels": {
        "visualizer": {"type": "string-tiles", "traceMarker": "TRACE:"},
        "sampleTests": [{"label": "Hello World", "input": "", "expected": "vowels=3, consonants=7"}],
        "solution": wrap_solution(
            "",
            STRING_TRACE_HELPER,
            """
    public static int[] count(String s) {
        char[] chars = s.toCharArray();
        int v = 0, c = 0;
        for (int i = 0; i < chars.length; i++) {
            char ch = Character.toLowerCase(chars[i]);
            if (ch == 'a' || ch == 'e' || ch == 'i' || ch == 'o' || ch == 'u') {
                v++;
                trace(chars, i, -1, "Index " + i + ": '" + ch + "' is a vowel (v=" + v + ")");
            } else if (Character.isLetter(ch)) {
                c++;
                trace(chars, i, -1, "Index " + i + ": '" + ch + "' is a consonant (c=" + c + ")");
            } else {
                trace(chars, i, -1, "Index " + i + ": '" + ch + "' is not a letter — skip");
            }
        }
        return new int[]{v, c};
    }

    public static void main(String[] args) {
        int[] r = count("Hello World");
        System.out.println("vowels=" + r[0] + ", consonants=" + r[1]);
    }""",
        ),
    },
    "string-compression": {
        "visualizer": {"type": "string-tiles", "traceMarker": "TRACE:"},
        "sampleTests": [{"label": "Run", "input": "", "expected": "aaabbc → a3b2c1"}],
        "solution": wrap_solution(
            "",
            STRING_TRACE_HELPER,
            """
    public static String compress(String s) {
        if (s.isEmpty()) return s;
        char[] chars = s.toCharArray();
        StringBuilder out = new StringBuilder();
        int count = 1;
        trace(chars, 0, -1, "Start at index 0: current char = '" + chars[0] + "', count = 1");
        for (int i = 1; i < chars.length; i++) {
            if (chars[i] == chars[i - 1]) {
                count++;
                trace(chars, i, -1, "Same letter as before — bump count to " + count);
            } else {
                out.append(chars[i - 1]).append(count);
                trace(chars, i, -1, "New letter '" + chars[i] + "' — write '" + chars[i-1] + count + "' and reset count to 1");
                count = 1;
            }
        }
        out.append(chars[chars.length - 1]).append(count);
        trace(chars, chars.length - 1, -1, "End: append final run '" + chars[chars.length-1] + count + "'");
        return out.toString();
    }

    public static void main(String[] args) {
        String s = "aaabbc";
        System.out.println(s + " → " + compress(s));
    }""",
        ),
    },

    # ─── stacks: tracers + viz + sample tests ─────────────────────────────
    "stack-push-pop": {
        "visualizer": {"type": "stack-plates", "traceMarker": "TRACE:"},
        "sampleTests": [{"label": "LIFO", "input": "", "expected": "4\n3\n2\n1"}],
        "solution": wrap_solution(
            "import java.util.*;\n\n",
            STACK_TRACE_HELPER,
            """
    public static void main(String[] args) {
        List<Integer> stack = new ArrayList<>();
        int[] values = {1, 2, 3, 4};
        for (int v : values) {
            stack.add(v);
            traceStack(stack, "push", "Pushed " + v + " onto the top of the stack");
        }
        while (!stack.isEmpty()) {
            int top = stack.remove(stack.size() - 1);
            traceStack(stack, "pop", "Popped " + top + " off the top");
            System.out.println(top);
        }
    }""",
        ),
    },
    "stack-balanced-parens": {
        "visualizer": {"type": "stack-plates", "traceMarker": "TRACE:"},
        "sampleTests": [{"label": "Balanced", "input": "", "expected": "({[]}) → true"}],
        "solution": wrap_solution(
            "import java.util.*;\n\n",
            STACK_TRACE_HELPER,
            """
    public static boolean isBalanced(String s) {
        List<Integer> stack = new ArrayList<>();
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '(' || c == '[' || c == '{') {
                stack.add((int) c);
                traceStack(stack, "push", "Saw opener '" + c + "' — push it on the stack");
            } else if (c == ')' || c == ']' || c == '}') {
                if (stack.isEmpty()) {
                    traceStack(stack, "pop", "Saw closer '" + c + "' but the stack is empty — not balanced");
                    return false;
                }
                int top = stack.remove(stack.size() - 1);
                char match = (c == ')') ? '(' : (c == ']') ? '[' : '{';
                if (top != match) {
                    traceStack(stack, "pop", "Closer '" + c + "' does not match opener '" + (char)top + "' — not balanced");
                    return false;
                }
                traceStack(stack, "pop", "Closer '" + c + "' matches opener '" + (char)top + "' — pop it");
            }
        }
        traceStack(stack, "done", stack.isEmpty() ? "All openers matched — balanced!" : "Some openers left unmatched");
        return stack.isEmpty();
    }

    public static void main(String[] args) {
        String s = "({[]})";
        System.out.println(s + " → " + isBalanced(s));
    }""",
        ),
    },
    "stack-reverse-string": {
        "visualizer": {"type": "stack-plates", "traceMarker": "TRACE:"},
        "sampleTests": [{"label": "Reverse", "input": "", "expected": "hello → olleh"}],
        "solution": wrap_solution(
            "import java.util.*;\n\n",
            STACK_TRACE_HELPER,
            """
    public static String reverse(String s) {
        List<Integer> stack = new ArrayList<>();
        for (int i = 0; i < s.length(); i++) {
            stack.add((int) s.charAt(i));
            traceStack(stack, "push", "Push letter '" + s.charAt(i) + "' onto the stack");
        }
        StringBuilder sb = new StringBuilder();
        while (!stack.isEmpty()) {
            int top = stack.remove(stack.size() - 1);
            sb.append((char) top);
            traceStack(stack, "pop", "Pop '" + (char)top + "' off — appended to answer");
        }
        return sb.toString();
    }

    public static void main(String[] args) {
        String s = "hello";
        System.out.println(s + " → " + reverse(s));
    }""",
        ),
    },

    # ─── queues: tracers + viz + sample tests ─────────────────────────────
    "queue-array": {
        "visualizer": {"type": "queue-line", "traceMarker": "TRACE:"},
        "sampleTests": [{"label": "FIFO", "input": "", "expected": "10\n20\n30"}],
        "solution": wrap_solution(
            "import java.util.*;\n\n",
            QUEUE_TRACE_HELPER,
            """
    static List<Integer> q = new ArrayList<>();

    public static void enqueue(int v) {
        q.add(v);
        traceQueue(q, "enqueue", "A new person (value " + v + ") joins the back of the line");
    }

    public static int dequeue() {
        int v = q.remove(0);
        traceQueue(q, "dequeue", "The front person (value " + v + ") walks away");
        return v;
    }

    public static void main(String[] args) {
        enqueue(10);
        enqueue(20);
        enqueue(30);
        System.out.println(dequeue());
        System.out.println(dequeue());
        System.out.println(dequeue());
    }""",
        ),
    },
    "queue-circular": {
        "visualizer": {"type": "queue-line", "traceMarker": "TRACE:"},
        "sampleTests": [{"label": "Wrap around", "input": "", "expected": "1\n2\n3"}],
        "solution": wrap_solution(
            "import java.util.*;\n\n",
            QUEUE_TRACE_HELPER,
            """
    // Simplified circular queue backed by a fixed-size ring buffer.
    static int[] ring = new int[4];
    static int head = 0, tail = 0, size = 0;

    static List<Integer> snapshot() {
        List<Integer> list = new ArrayList<>();
        for (int i = 0; i < size; i++) list.add(ring[(head + i) % ring.length]);
        return list;
    }

    public static void enqueue(int v) {
        if (size == ring.length) {
            traceQueue(snapshot(), "enqueue-fail", "Ring is full — cannot add " + v);
            return;
        }
        ring[tail] = v;
        tail = (tail + 1) % ring.length;
        size++;
        traceQueue(snapshot(), "enqueue", "Enqueued " + v + " (head=" + head + ", tail=" + tail + ")");
    }

    public static int dequeue() {
        int v = ring[head];
        head = (head + 1) % ring.length;
        size--;
        traceQueue(snapshot(), "dequeue", "Dequeued " + v + " (head now " + head + ")");
        return v;
    }

    public static void main(String[] args) {
        enqueue(1); enqueue(2); enqueue(3);
        System.out.println(dequeue());
        enqueue(4);            // wraps around
        System.out.println(dequeue());
        System.out.println(dequeue());
    }""",
        ),
    },
    "queue-two-stacks": {
        "visualizer": {"type": "queue-line", "traceMarker": "TRACE:"},
        "sampleTests": [{"label": "FIFO via stacks", "input": "", "expected": "1\n2\n3"}],
        "solution": wrap_solution(
            "import java.util.*;\n\n",
            QUEUE_TRACE_HELPER,
            """
    static List<Integer> inbox = new ArrayList<>();   // stack A
    static List<Integer> outbox = new ArrayList<>();  // stack B

    static List<Integer> snapshot() {
        // Front = top of outbox (reversed) + bottom of inbox
        List<Integer> shown = new ArrayList<>();
        for (int i = outbox.size() - 1; i >= 0; i--) shown.add(outbox.get(i));
        shown.addAll(inbox);
        return shown;
    }

    public static void enqueue(int v) {
        inbox.add(v);
        traceQueue(snapshot(), "enqueue", "Push " + v + " onto the inbox stack");
    }

    public static int dequeue() {
        if (outbox.isEmpty()) {
            while (!inbox.isEmpty()) outbox.add(inbox.remove(inbox.size() - 1));
            traceQueue(snapshot(), "shuffle", "Outbox empty — pour inbox into outbox to reverse the order");
        }
        int v = outbox.remove(outbox.size() - 1);
        traceQueue(snapshot(), "dequeue", "Pop " + v + " from the outbox — that's the true front");
        return v;
    }

    public static void main(String[] args) {
        enqueue(1); enqueue(2); enqueue(3);
        System.out.println(dequeue());
        System.out.println(dequeue());
        System.out.println(dequeue());
    }""",
        ),
    },
}


# ────────────────────────────────────────────────────────────────────────────
# NEW arrays programs to append to the Arrays topic
# ────────────────────────────────────────────────────────────────────────────

def arr_program(pid, title, difficulty, statement, approach, stub, solution_body,
                walkthrough, time_c, space_c, bugs, samples):
    return {
        "id": pid,
        "title": title,
        "difficulty": difficulty,
        "visualizer": {"type": "array-boxes", "traceMarker": "TRACE:"},
        "statement": statement,
        "approach": approach,
        "stub": stub,
        "solution": wrap_solution("", ARR_TRACE_HELPER, solution_body),
        "walkthrough": walkthrough,
        "complexity": {"time": time_c, "space": space_c},
        "bugs": bugs,
        "sampleTests": samples,
    }


NEW_ARRAY_PROGRAMS = [
    arr_program(
        "array-missing-number",
        "Missing Number in 1..n",
        "Easy",
        "Given an array containing n distinct numbers taken from the range 1..n+1, "
        "with exactly one number missing, find that missing number.\n\n"
        "Example: for [3, 1, 5, 4] (n=4, range 1..5), the missing number is 2.",
        "The sum of 1..N is N*(N+1)/2. Subtract the array's sum from the expected sum — "
        "what's left is the one number that never showed up.",
        """public class Main {
    public static int missing(int[] arr) {
        // TODO: return the missing number from 1..n+1
        return -1;
    }

    public static void main(String[] args) {
        int[] arr = {3, 1, 5, 4};
        System.out.println("missing = " + missing(arr));
    }
}
""",
        """
    public static int missing(int[] arr) {
        int n = arr.length + 1;
        int expected = n * (n + 1) / 2;
        int sum = 0;
        for (int i = 0; i < arr.length; i++) {
            sum += arr[i];
            trace(arr, i, -1, "Add arr[" + i + "]=" + arr[i] + " → running sum=" + sum);
        }
        int missing = expected - sum;
        trace(arr, -1, -1, "Expected sum " + expected + " − actual sum " + sum + " = " + missing);
        return missing;
    }

    public static void main(String[] args) {
        int[] arr = {3, 1, 5, 4};
        System.out.println("missing = " + missing(arr));
    }""",
        [
            {"line": "int n = arr.length + 1;", "note": "Since one number is missing, the full range is one longer than the array."},
            {"line": "int expected = n * (n + 1) / 2;", "note": "Closed-form sum of the first n natural numbers."},
            {"line": "sum += arr[i];", "note": "Tally what we actually have."},
            {"line": "return expected - sum;", "note": "The gap between what should be there and what is there is the missing value."},
        ],
        "O(n)", "O(1)",
        [
            "Overflow when n is huge — use `long` if the sum could exceed Integer.MAX_VALUE.",
            "Off-by-one on n: it's `arr.length + 1`, not `arr.length`.",
            "Assumes exactly one missing number in the range — this trick breaks with duplicates.",
        ],
        [{"label": "Missing 2", "input": "", "expected": "missing = 2"}],
    ),
    arr_program(
        "array-move-zeros",
        "Move Zeros to the End",
        "Easy",
        "Move every zero in the array to the end, keeping the order of the non-zero elements. "
        "Modify the array in place.\n\nExample: [0, 1, 0, 3, 12] → [1, 3, 12, 0, 0].",
        "Keep a 'write' pointer that only advances when we copy a non-zero value. "
        "After sweeping through, everything from `write` onward is filled with zeros.",
        """public class Main {
    public static void moveZeros(int[] arr) {
        // TODO: shuffle non-zeros to the front, zeros to the back
    }

    public static void main(String[] args) {
        int[] arr = {0, 1, 0, 3, 12};
        moveZeros(arr);
        System.out.println(java.util.Arrays.toString(arr));
    }
}
""",
        """
    public static void moveZeros(int[] arr) {
        int write = 0;
        trace(arr, write, -1, "Start: write pointer at 0");
        for (int read = 0; read < arr.length; read++) {
            if (arr[read] != 0) {
                arr[write] = arr[read];
                trace(arr, write, read, "arr[" + read + "]=" + arr[read] + " is non-zero → copy into slot " + write);
                write++;
            } else {
                trace(arr, write, read, "arr[" + read + "] is zero — skip");
            }
        }
        while (write < arr.length) {
            arr[write] = 0;
            trace(arr, write, -1, "Fill slot " + write + " with a zero");
            write++;
        }
    }

    public static void main(String[] args) {
        int[] arr = {0, 1, 0, 3, 12};
        moveZeros(arr);
        System.out.println(java.util.Arrays.toString(arr));
    }""",
        [
            {"line": "int write = 0;", "note": "Where the next non-zero should land."},
            {"line": "if (arr[read] != 0)", "note": "Non-zeros ride forward; zeros are ignored on the first pass."},
            {"line": "arr[write] = arr[read]; write++;", "note": "Copy and advance the write cursor."},
            {"line": "while (write < arr.length)", "note": "Pad the tail with zeros for the elements we skipped."},
        ],
        "O(n)", "O(1)",
        [
            "Using two arrays defeats the point — the challenge is 'in place'.",
            "Forgetting to zero out the tail leaves stale non-zero values behind.",
            "If `read` and `write` are the same index, you don't have to copy — but doing so is harmless.",
        ],
        [{"label": "Mixed", "input": "", "expected": "[1, 3, 12, 0, 0]"}],
    ),
    arr_program(
        "array-is-sorted",
        "Is the Array Sorted?",
        "Easy",
        "Return true if the array is sorted in non-decreasing order, false otherwise. "
        "An empty array or a one-element array counts as sorted.",
        "Walk through pairs of neighbours — the moment you find a smaller value after a larger one, "
        "return false. Otherwise it's sorted.",
        """public class Main {
    public static boolean isSorted(int[] arr) {
        // TODO
        return false;
    }

    public static void main(String[] args) {
        int[] arr = {1, 3, 3, 5, 8};
        System.out.println(isSorted(arr));
    }
}
""",
        """
    public static boolean isSorted(int[] arr) {
        for (int i = 1; i < arr.length; i++) {
            trace(arr, i - 1, i, "Compare arr[" + (i-1) + "]=" + arr[i-1] + " with arr[" + i + "]=" + arr[i]);
            if (arr[i] < arr[i - 1]) {
                trace(arr, i - 1, i, "arr[" + i + "] is smaller than the one before — not sorted");
                return false;
            }
        }
        trace(arr, -1, -1, "No inversion found — the array is sorted");
        return true;
    }

    public static void main(String[] args) {
        int[] arr = {1, 3, 3, 5, 8};
        System.out.println(isSorted(arr));
    }""",
        [
            {"line": "for (int i = 1; i < arr.length; i++)", "note": "Start from index 1 so we can look at arr[i-1] safely."},
            {"line": "if (arr[i] < arr[i - 1])", "note": "Strict `<` allows duplicates (non-decreasing)."},
            {"line": "return true;", "note": "Reaching the end means every pair was in order."},
        ],
        "O(n)", "O(1)",
        [
            "Using `<=` mistakenly forbids equal neighbours.",
            "Starting at i=0 causes an out-of-bounds read at arr[i-1].",
            "Sorting first would give the answer but is O(n log n) — overkill.",
        ],
        [{"label": "Sorted", "input": "", "expected": "true"}],
    ),
    arr_program(
        "array-pair-sum",
        "Pair with a Given Sum",
        "Easy",
        "Given a sorted array and a target, return the pair of values that add up to the target, "
        "or [-1, -1] if no such pair exists.\n\n"
        "Example: arr=[1, 3, 4, 7, 11], target=10 → [3, 7].",
        "Use two pointers, one at each end. If they sum too low, advance the left pointer to grow the sum; "
        "if too high, retreat the right pointer. Meet in the middle.",
        """public class Main {
    public static int[] pairSum(int[] arr, int target) {
        // TODO
        return new int[]{-1, -1};
    }

    public static void main(String[] args) {
        int[] arr = {1, 3, 4, 7, 11};
        System.out.println(java.util.Arrays.toString(pairSum(arr, 10)));
    }
}
""",
        """
    public static int[] pairSum(int[] arr, int target) {
        int left = 0, right = arr.length - 1;
        trace(arr, left, right, "Start: pointers at both ends, target=" + target);
        while (left < right) {
            int s = arr[left] + arr[right];
            if (s == target) {
                trace(arr, left, right, "Sum " + s + " == target — found the pair!");
                return new int[]{arr[left], arr[right]};
            } else if (s < target) {
                trace(arr, left, right, "Sum " + s + " < target — nudge left pointer right");
                left++;
            } else {
                trace(arr, left, right, "Sum " + s + " > target — nudge right pointer left");
                right--;
            }
        }
        trace(arr, -1, -1, "Pointers crossed — no valid pair");
        return new int[]{-1, -1};
    }

    public static void main(String[] args) {
        int[] arr = {1, 3, 4, 7, 11};
        System.out.println(java.util.Arrays.toString(pairSum(arr, 10)));
    }""",
        [
            {"line": "int left = 0, right = arr.length - 1;", "note": "Two pointers at the extremes."},
            {"line": "if (s == target)", "note": "Direct hit — return the pair."},
            {"line": "else if (s < target) left++;", "note": "We need a bigger sum — grow it from the small side."},
            {"line": "else right--;", "note": "We need a smaller sum — shrink from the large side."},
        ],
        "O(n)", "O(1)",
        [
            "This trick only works on a *sorted* array. If unsorted, sort first or use a HashSet.",
            "`while (left <= right)` allows the same index to be used twice (arr[i] + arr[i]).",
            "Returning indices vs values — read the prompt carefully.",
        ],
        [{"label": "10", "input": "", "expected": "[3, 7]"}],
    ),
    arr_program(
        "array-merge-sorted",
        "Merge Two Sorted Arrays",
        "Easy",
        "Given two arrays a and b, both sorted in ascending order, return a new sorted array "
        "containing all elements of both.\n\nExample: [1,4,7] + [2,3,8] → [1,2,3,4,7,8].",
        "Walk two pointers, one in each array. Repeatedly append the smaller front element to the result "
        "and advance that pointer.",
        """public class Main {
    public static int[] merge(int[] a, int[] b) {
        // TODO
        return new int[0];
    }

    public static void main(String[] args) {
        int[] a = {1, 4, 7};
        int[] b = {2, 3, 8};
        System.out.println(java.util.Arrays.toString(merge(a, b)));
    }
}
""",
        """
    public static int[] merge(int[] a, int[] b) {
        int[] out = new int[a.length + b.length];
        int i = 0, j = 0, k = 0;
        trace(out, k, -1, "Start with an empty output; i=0, j=0");
        while (i < a.length && j < b.length) {
            if (a[i] <= b[j]) {
                out[k] = a[i];
                trace(out, k, -1, "Take a[" + i + "]=" + a[i] + " → out[" + k + "]");
                i++;
            } else {
                out[k] = b[j];
                trace(out, k, -1, "Take b[" + j + "]=" + b[j] + " → out[" + k + "]");
                j++;
            }
            k++;
        }
        while (i < a.length) { out[k++] = a[i++]; trace(out, k - 1, -1, "Drain remaining from a"); }
        while (j < b.length) { out[k++] = b[j++]; trace(out, k - 1, -1, "Drain remaining from b"); }
        return out;
    }

    public static void main(String[] args) {
        int[] a = {1, 4, 7};
        int[] b = {2, 3, 8};
        System.out.println(java.util.Arrays.toString(merge(a, b)));
    }""",
        [
            {"line": "int[] out = new int[a.length + b.length];", "note": "Result holds every element from both inputs."},
            {"line": "if (a[i] <= b[j])", "note": "`<=` keeps the merge stable — equal values from `a` go first."},
            {"line": "while (i < a.length)", "note": "Copy over whatever's left when one side runs out."},
        ],
        "O(n + m)", "O(n + m)",
        [
            "Using `<` breaks stability but still returns a valid sorted array.",
            "Forgetting the two 'drain' loops leaves the tail of the longer array off.",
            "Advancing both pointers on a tie double-copies the equal value.",
        ],
        [{"label": "Mixed", "input": "", "expected": "[1, 2, 3, 4, 7, 8]"}],
    ),
    arr_program(
        "array-intersection",
        "Intersection of Two Arrays",
        "Medium",
        "Return the values that appear in both arrays. Order does not matter. Do not report duplicates.\n\n"
        "Example: [1, 2, 2, 3, 4] ∩ [2, 3, 3, 5] → [2, 3].",
        "Drop the first array into a HashSet. Walk the second array; each time you find a value that's in "
        "the set, add it to the result and remove it from the set so you don't count it twice.",
        """public class Main {
    public static java.util.List<Integer> intersect(int[] a, int[] b) {
        // TODO
        return new java.util.ArrayList<>();
    }

    public static void main(String[] args) {
        int[] a = {1, 2, 2, 3, 4};
        int[] b = {2, 3, 3, 5};
        System.out.println(intersect(a, b));
    }
}
""",
        """
    public static java.util.List<Integer> intersect(int[] a, int[] b) {
        java.util.Set<Integer> set = new java.util.HashSet<>();
        for (int v : a) set.add(v);
        java.util.List<Integer> out = new java.util.ArrayList<>();
        for (int j = 0; j < b.length; j++) {
            trace(b, j, -1, "Look at b[" + j + "]=" + b[j] + "; set so far = " + set);
            if (set.remove(b[j])) {
                out.add(b[j]);
                trace(b, j, -1, "b[" + j + "] is in the set — add to answer, remove to avoid duplicates");
            }
        }
        return out;
    }

    public static void main(String[] args) {
        int[] a = {1, 2, 2, 3, 4};
        int[] b = {2, 3, 3, 5};
        System.out.println(intersect(a, b));
    }""",
        [
            {"line": "Set<Integer> set = new HashSet<>();", "note": "HashSet gives O(1) membership checks."},
            {"line": "if (set.remove(b[j]))", "note": "Combine 'contains' and 'remove' in one call — remove returns true only if it was there."},
            {"line": "out.add(b[j]);", "note": "Add to the answer; because we removed it, we won't double-count."},
        ],
        "O(n + m)", "O(n)",
        [
            "Using `set.contains(x)` then `out.add(x)` without removing lets duplicates in `b` slip through.",
            "Sorting both arrays and merging works but is O((n+m) log(n+m)).",
            "For very large arrays with tight memory, sort-then-scan is more space-friendly.",
        ],
        [{"label": "Common 2,3", "input": "", "expected": "[2, 3]"}],
    ),
    arr_program(
        "array-subarray-sum",
        "Subarray with Given Sum",
        "Medium",
        "Given an array of positive integers and a target sum, return the [start, end] indices "
        "(inclusive) of a contiguous subarray that sums to the target, or [-1, -1] if none exists.\n\n"
        "Example: arr=[1, 3, 2, 5, 1, 1], target=8 → indices [1, 3] (values 3+2+5).",
        "Sliding window: expand the window on the right while the sum is too small, shrink from the left "
        "while it's too big. Positive numbers guarantee the sum moves monotonically as pointers shift.",
        """public class Main {
    public static int[] subarraySum(int[] arr, int target) {
        // TODO
        return new int[]{-1, -1};
    }

    public static void main(String[] args) {
        int[] arr = {1, 3, 2, 5, 1, 1};
        System.out.println(java.util.Arrays.toString(subarraySum(arr, 8)));
    }
}
""",
        """
    public static int[] subarraySum(int[] arr, int target) {
        int left = 0, sum = 0;
        for (int right = 0; right < arr.length; right++) {
            sum += arr[right];
            trace(arr, left, right, "Extend window to " + right + "; sum=" + sum);
            while (sum > target && left <= right) {
                sum -= arr[left];
                left++;
                trace(arr, left, right, "Sum too big — shrink from left; sum=" + sum);
            }
            if (sum == target) {
                trace(arr, left, right, "Sum equals target — found window [" + left + ", " + right + "]");
                return new int[]{left, right};
            }
        }
        trace(arr, -1, -1, "Walked the whole array with no matching window");
        return new int[]{-1, -1};
    }

    public static void main(String[] args) {
        int[] arr = {1, 3, 2, 5, 1, 1};
        System.out.println(java.util.Arrays.toString(subarraySum(arr, 8)));
    }""",
        [
            {"line": "sum += arr[right];", "note": "Grow the window by one element on the right."},
            {"line": "while (sum > target && left <= right)", "note": "Shrink from the left until the sum fits again."},
            {"line": "if (sum == target)", "note": "Exact hit — return the current window's bounds."},
        ],
        "O(n)", "O(1)",
        [
            "Sliding window only works for *positive* values. Negatives require a prefix-sum + HashMap approach.",
            "Off-by-one: return `[left, right]` inclusive — don't add or subtract 1 from either bound.",
            "`while (sum > target)` without `left <= right` can underflow into arr[-1].",
        ],
        [{"label": "8 in [1,3,2,5,1,1]", "input": "", "expected": "[1, 3]"}],
    ),
]


def main():
    data = json.loads(CONTENT.read_text())

    changed = 0
    added = 0

    # Apply updates to existing programs
    for topic in data["topics"]:
        for prog in topic["programs"]:
            if prog["id"] in UPDATES:
                for k, v in UPDATES[prog["id"]].items():
                    prog[k] = v
                changed += 1

    # Append new arrays programs
    for topic in data["topics"]:
        if topic["id"] == "arrays":
            existing_ids = {p["id"] for p in topic["programs"]}
            for np in NEW_ARRAY_PROGRAMS:
                if np["id"] in existing_ids:
                    # Overwrite
                    topic["programs"] = [
                        (np if p["id"] == np["id"] else p) for p in topic["programs"]
                    ]
                else:
                    topic["programs"].append(np)
                    added += 1

    CONTENT.write_text(json.dumps(data, indent=2))
    print(f"Updated fields on {changed} existing programs.")
    print(f"Added {added} new programs.")
    total = sum(len(t["programs"]) for t in data["topics"])
    print(f"Total programs now: {total}")


if __name__ == "__main__":
    main()
