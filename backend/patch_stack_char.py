"""Fix the balanced-parens and reverse-string stack visualizers so the plates
show the actual bracket characters instead of ASCII codes.

Approach: use `List<Character>` in the code (idiomatic Java) and add a new
`traceStack` overload in the backend-only traceCode that serializes each
value as a quoted char.
"""
import json
from pathlib import Path

CONTENT = Path("/app/backend/content/programs.json")


STACK_CHAR_HELPER = r"""    static void traceStack(java.util.List<Character> stack, String op, String note) {
        StringBuilder sb = new StringBuilder("TRACE:{\"kind\":\"stack\",\"stack\":[");
        for (int k = 0; k < stack.size(); k++) {
            if (k > 0) sb.append(',');
            sb.append('"').append(stack.get(k)).append('"');
        }
        sb.append("],\"op\":\"").append(op).append("\",\"note\":\"")
          .append(note.replace("\"", "'")).append("\"}");
        System.out.println(sb);
    }
"""

BALANCED_PARENS_CLEAN = """import java.util.*;

public class Main {
    public static boolean isBalanced(String s) {
        List<Character> stack = new ArrayList<>();
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '(' || c == '[' || c == '{') {
                stack.add(c);
            } else if (c == ')' || c == ']' || c == '}') {
                if (stack.isEmpty()) return false;
                char top = stack.remove(stack.size() - 1);
                char match = (c == ')') ? '(' : (c == ']') ? '[' : '{';
                if (top != match) return false;
            }
        }
        return stack.isEmpty();
    }

    public static void main(String[] args) {
        String s = "({[]})";
        System.out.println(s + " → " + isBalanced(s));
    }
}
"""

BALANCED_PARENS_TRACED = f"""import java.util.*;

public class Main {{
{STACK_CHAR_HELPER}
    public static boolean isBalanced(String s) {{
        List<Character> stack = new ArrayList<>();
        for (int i = 0; i < s.length(); i++) {{
            char c = s.charAt(i);
            if (c == '(' || c == '[' || c == '{{') {{
                stack.add(c);
                traceStack(stack, "push", "Saw opener '" + c + "' — push it on the stack");
            }} else if (c == ')' || c == ']' || c == '}}') {{
                if (stack.isEmpty()) {{
                    traceStack(stack, "pop", "Saw closer '" + c + "' but the stack is empty — not balanced");
                    return false;
                }}
                char top = stack.remove(stack.size() - 1);
                char match = (c == ')') ? '(' : (c == ']') ? '[' : '{{';
                if (top != match) {{
                    traceStack(stack, "pop", "Closer '" + c + "' does not match opener '" + top + "' — not balanced");
                    return false;
                }}
                traceStack(stack, "pop", "Closer '" + c + "' matches opener '" + top + "' — pop it");
            }}
        }}
        traceStack(stack, "done", stack.isEmpty() ? "All openers matched — balanced!" : "Some openers left unmatched");
        return stack.isEmpty();
    }}

    public static void main(String[] args) {{
        String s = "({{[]}})";
        System.out.println(s + " → " + isBalanced(s));
    }}
}}
"""

REVERSE_STRING_CLEAN = """public class Main {
    public static String reverse(String s) {
        java.util.List<Character> stack = new java.util.ArrayList<>();
        for (int i = 0; i < s.length(); i++) {
            stack.add(s.charAt(i));
        }
        StringBuilder sb = new StringBuilder();
        while (!stack.isEmpty()) {
            sb.append(stack.remove(stack.size() - 1));
        }
        return sb.toString();
    }

    public static void main(String[] args) {
        String s = "hello";
        System.out.println(s + " → " + reverse(s));
    }
}
"""

REVERSE_STRING_TRACED = f"""public class Main {{
{STACK_CHAR_HELPER}
    public static String reverse(String s) {{
        java.util.List<Character> stack = new java.util.ArrayList<>();
        for (int i = 0; i < s.length(); i++) {{
            stack.add(s.charAt(i));
            traceStack(stack, "push", "Push letter '" + s.charAt(i) + "' onto the stack");
        }}
        StringBuilder sb = new StringBuilder();
        while (!stack.isEmpty()) {{
            char top = stack.remove(stack.size() - 1);
            sb.append(top);
            traceStack(stack, "pop", "Pop '" + top + "' off — appended to answer");
        }}
        return sb.toString();
    }}

    public static void main(String[] args) {{
        String s = "hello";
        System.out.println(s + " → " + reverse(s));
    }}
}}
"""


def main():
    d = json.loads(CONTENT.read_text())
    patches = {
        "stack-balanced-parens": (BALANCED_PARENS_CLEAN, BALANCED_PARENS_TRACED),
        "stack-reverse-string": (REVERSE_STRING_CLEAN, REVERSE_STRING_TRACED),
    }
    n = 0
    for topic in d["topics"]:
        for p in topic["programs"]:
            if p["id"] in patches:
                clean, traced = patches[p["id"]]
                p["solution"] = clean
                p["traceCode"] = traced
                n += 1
    CONTENT.write_text(json.dumps(d, indent=2))
    print(f"Patched {n} programs.")


if __name__ == "__main__":
    main()
