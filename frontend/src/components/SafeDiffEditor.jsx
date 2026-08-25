import { useRef, useEffect } from "react";
import { DiffEditor } from "@monaco-editor/react";

/**
 * SafeDiffEditor — wraps @monaco-editor/react's DiffEditor to prevent the
 * "TextModel got disposed before DiffEditorWidget model got reset" console
 * error that fires when the widget unmounts before Monaco can flush its
 * internal onDidChange listeners.
 *
 * We capture the editor + models on mount and dispose them in a controlled
 * order on unmount (release model refs on the widget first, then dispose).
 */
export function SafeDiffEditor(props) {
  const editorRef = useRef(null);

  useEffect(() => {
    return () => {
      const editor = editorRef.current;
      if (!editor) return;
      try {
        const original = editor.getOriginalEditor()?.getModel() ?? null;
        const modified = editor.getModifiedEditor()?.getModel() ?? null;
        // Clear the widget's model refs BEFORE the underlying models dispose,
        // so the internal listener has nothing to react to.
        editor.setModel({ original: null, modified: null });
        original?.dispose();
        modified?.dispose();
      } catch {
        // If Monaco has already torn things down, swallow — the whole point
        // is to prevent the noisy console error.
      }
      editorRef.current = null;
    };
  }, []);

  return (
    <DiffEditor
      {...props}
      keepCurrentOriginalModel
      keepCurrentModifiedModel
      onMount={(editor, monaco) => {
        editorRef.current = editor;
        props.onMount?.(editor, monaco);
      }}
    />
  );
}
