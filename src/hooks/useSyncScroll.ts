import { useRef } from "react";
import type { RefObject } from "react";
import type { MarkdownEditorHandle } from "../components/EditorPane";

export function useSyncScroll(editorRef: RefObject<MarkdownEditorHandle | null>) {
  const previewRef = useRef<HTMLDivElement>(null);
  const syncingRef = useRef<"editor" | "preview" | null>(null);

  function onEditorScroll() {
    const editor = editorRef.current;
    const preview = previewRef.current;
    if (!editor || !preview || syncingRef.current === "editor") return;
    const { scrollTop, scrollHeight, clientHeight } = editor.getScrollInfo();
    const sourceRange = scrollHeight - clientHeight;
    const targetRange = preview.scrollHeight - preview.clientHeight;
    syncingRef.current = "preview";
    preview.scrollTop = (sourceRange > 0 ? scrollTop / sourceRange : 0) * Math.max(0, targetRange);
    requestAnimationFrame(() => {
      if (syncingRef.current === "preview") syncingRef.current = null;
    });
  }

  function onPreviewScroll() {
    const editor = editorRef.current;
    const preview = previewRef.current;
    if (!editor || !preview || syncingRef.current === "preview") return;
    const sourceRange = preview.scrollHeight - preview.clientHeight;
    const { scrollHeight, clientHeight } = editor.getScrollInfo();
    const targetRange = scrollHeight - clientHeight;
    syncingRef.current = "editor";
    editor.setScrollTop((sourceRange > 0 ? preview.scrollTop / sourceRange : 0) * Math.max(0, targetRange));
    requestAnimationFrame(() => {
      if (syncingRef.current === "editor") syncingRef.current = null;
    });
  }

  return {
    previewRef,
    onEditorScroll,
    onPreviewScroll,
  };
}
