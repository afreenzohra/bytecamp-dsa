// Small heuristic that picks a one-liner for the penguin's speech bubble based
// on the compiler/runtime error text or, for wrong answers, the diff between
// expected and actual stdout. All hints are short and friendly.

// Ordered: first match wins. Patterns are matched against combined stderr.
const COMPILE_PATTERNS = [
  [/cannot find symbol/i, "That name doesn't exist. Check spelling or imports."],
  [/';' expected/i, "Missing a semicolon on that line."],
  [/'\)' expected/i, "You forgot a closing parenthesis )."],
  [/'\('.*expected/i, "Missing an opening parenthesis ("],
  [/reached end of file while parsing/i, "You're missing a closing } brace somewhere."],
  [/class, interface, enum, or record expected/i, "Code sits outside a class. Wrap it in `class Main { … }`."],
  [/illegal start of expression/i, "That token doesn't belong there. Look at the ^ arrow."],
  [/illegal start of type/i, "Something's off before that keyword. Check for stray tokens."],
  [/incompatible types.*int.*String/i, "int and String don't mix. Use `Integer.parseInt` or `String.valueOf`."],
  [/incompatible types/i, "The types don't match. Check the variable type."],
  [/unclosed string literal/i, "Unclosed string — add the missing \" ."],
  [/unclosed character literal/i, "Unclosed character — add the missing '."],
  [/possible lossy conversion/i, "Add an explicit cast, e.g. `(int) x`."],
  [/variable .* might not have been initialized/i, "Give the variable a starting value before you read it."],
  [/array required, but .* found/i, "You're indexing something that isn't an array."],
  [/cannot be applied to given types/i, "Method arguments don't match. Check the parameter types."],
  [/method .* is not defined/i, "That method doesn't exist yet — did you spell it right?"],
  [/non-static (variable|method) .* cannot be referenced from a static context/i,
    "Called an instance member from `static`. Make the field static, or create an object first."],
  [/duplicate class/i, "Two classes share the same name in this file."],
  [/error: package .* does not exist/i, "That import path doesn't exist."],
  [/error: class .* is public, should be declared in a file named/i,
    "Public class name must match `Main` (the file is Main.java)."],
];

const RUNTIME_PATTERNS = [
  [/ArrayIndexOutOfBoundsException/i, "Index went past the array. Check your loop bound."],
  [/StringIndexOutOfBoundsException/i, "String index out of range. Check `< length()` vs `<= length()`."],
  [/NullPointerException/i, "You touched something that's null. Initialise it first."],
  [/NumberFormatException/i, "Tried to parse a value that isn't a number."],
  [/StackOverflowError/i, "Recursion never stops — add or fix the base case."],
  [/ArithmeticException.*\/ by zero/i, "You divided by zero. Guard the denominator."],
  [/ArithmeticException/i, "Arithmetic problem — divide by zero or overflow?"],
  [/ClassCastException/i, "That object isn't the type you're casting to."],
  [/ConcurrentModificationException/i, "Don't mutate a collection while iterating it."],
  [/OutOfMemoryError/i, "Something's growing unboundedly. Check your loop or recursion."],
  [/NoSuchElementException/i, "You read from an empty Scanner/iterator."],
  [/NegativeArraySizeException/i, "Array size can't be negative. Check the length calc."],
  [/InputMismatchException/i, "Scanner expected a different type than what stdin has."],
  [/Main method not found/i, "Missing `public static void main(String[] args)` in class Main."],
];

function pickErrorHint(text) {
  if (!text) return null;
  for (const [pat, hint] of COMPILE_PATTERNS) if (pat.test(text)) return hint;
  for (const [pat, hint] of RUNTIME_PATTERNS) if (pat.test(text)) return hint;
  return null;
}

function pickWrongAnswerHint(expected, actual) {
  const e = (expected ?? "").replace(/\s+$/g, "");
  const a = (actual ?? "").replace(/\s+$/g, "");
  if (!e && !a) return "No output at all — did you forget `System.out.println`?";
  if (!a) return "No output — is the print statement inside your method flow?";
  if (!e) return "Program printed extra output when nothing was expected.";
  if (e === a) return null; // shouldn't happen but guard

  // Only-case-different
  if (e.toLowerCase() === a.toLowerCase()) {
    return "Case mismatch — Java Strings are case-sensitive.";
  }
  // Whitespace-only difference
  if (e.replace(/\s+/g, "") === a.replace(/\s+/g, "")) {
    return "Same characters, different spacing. Check spaces or newlines.";
  }
  // Reversed
  if (a === e.split("").reverse().join("")) {
    return "Output looks reversed — check your loop direction.";
  }
  // Line-count mismatch
  const eLines = e.split("\n").length;
  const aLines = a.split("\n").length;
  if (aLines > eLines) return "You're printing too many lines. Extra println somewhere?";
  if (aLines < eLines) return "Missing some lines of output. Loop cutting off early?";
  // Off-by-one in numeric sequences: same length, first char position differs by 1
  if (e.length === a.length) {
    // If both look like arrays/numbers and diff is exactly one number shifted
    if (/^\[.*\]$/.test(e) && /^\[.*\]$/.test(a)) {
      return "Values are close but shifted. Off-by-one in your loop bound?";
    }
  }
  return "Output doesn't match. Compare it character by character.";
}

export function hintForError(stderr, compileStderr) {
  return pickErrorHint(stderr) || pickErrorHint(compileStderr) || "Read the compiler message — it points at the line.";
}

export function hintForWrong(expected, actual) {
  return pickWrongAnswerHint(expected, actual) || "Output doesn't match. Compare carefully.";
}
