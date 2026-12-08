import { useEffect, useImperativeHandle, useRef } from "react";
import type { DragEvent as ReactDragEvent, ReactNode, RefObject } from "react";
import { MONACO_THEME_NAME, monaco } from "./monaco";

export type MarkdownEditorHandle = {
  getSelectionOffsets: () => { start: number; end: number };
  replaceSelection: (content: string, separateBlocks?: boolean) => void;
  insertBlock: (content: string) => void;
  getScrollInfo: () => { scrollTop: number; scrollHeight: number; clientHeight: number };
  setScrollTop: (scrollTop: number) => void;
  focus: () => void;
};

type EditorPaneProps = {
  editorRef: RefObject<MarkdownEditorHandle | null>;
  markdown: string;
  dragActive: boolean;
  toolbar: ReactNode;
  onChange: (value: string) => void;
  onPaste: (event: ClipboardEvent) => void;
  onDrop: (event: ReactDragEvent<HTMLElement>) => void;
  onDragActiveChange: (active: boolean) => void;
  onScroll: () => void;
};

const EDITOR_FONT_FAMILY = '"Cascadia Code", "Cascadia Mono", Consolas, "SFMono-Regular", Menlo, "Microsoft YaHei", monospace';

export function EditorPane({ editorRef, ...props }: EditorPaneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const monacoEditorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const lastSyncedRef = useRef(props.markdown);
  const onChangeRef = useRef(props.onChange);
  const onPasteRef = useRef(props.onPaste);
  const onScrollRef = useRef(props.onScroll);

  useEffect(() => {
    onChangeRef.current = props.onChange;
    onPasteRef.current = props.onPaste;
    onScrollRef.current = props.onScroll;
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const model = monaco.editor.createModel(lastSyncedRef.current, "markdown");
    model.setEOL(monaco.editor.EndOfLineSequence.LF);

    const instance = monaco.editor.create(host, {
      model,
      theme: MONACO_THEME_NAME,
      automaticLayout: true,
      wordWrap: "on",
      minimap: { enabled: false },
      lineNumbers: "on",
      lineNumbersMinChars: 3,
      glyphMargin: false,
      folding: true,
      scrollBeyondLastLine: true,
      padding: { top: 16, bottom: 120 },
      fontSize: 14,
      lineHeight: 25,
      fontFamily: EDITOR_FONT_FAMILY,
      fontLigatures: false,
      tabSize: 4,
      insertSpaces: true,
      autoIndent: "keep",
      formatOnPaste: false,
      editContext: false,
      smoothScrolling: true,
      cursorBlinking: "smooth",
      renderLineHighlight: "line",
      overviewRulerBorder: false,
      hideCursorInOverviewRuler: true,
      overviewRulerLanes: 0,
      scrollbar: {
        verticalScrollbarSize: 10,
        horizontalScrollbarSize: 10,
      },
      quickSuggestions: false,
      wordBasedSuggestions: "off",
      suggestOnTriggerCharacters: false,
      unicodeHighlight: {
        ambiguousCharacters: false,
        invisibleCharacters: false,
      },
      placeholder: "在这里粘贴或编写 Markdown…",
      ariaLabel: "Markdown 编辑器",
    });

    monacoEditorRef.current = instance;
    (host as HTMLDivElement & { __monacoEditor?: monaco.editor.IStandaloneCodeEditor }).__monacoEditor = instance;

    const changeDisposable = model.onDidChangeContent(() => {
      const next = model.getValue(monaco.editor.EndOfLinePreference.LF);
      if (next === lastSyncedRef.current) return;
      lastSyncedRef.current = next;
      onChangeRef.current(next);
    });

    const scrollDisposable = instance.onDidScrollChange((event) => {
      if (event.scrollTopChanged) onScrollRef.current();
    });

    const handlePaste = (event: ClipboardEvent) => {
      onPasteRef.current(event);
    };
    host.addEventListener("paste", handlePaste, true);

    return () => {
      host.removeEventListener("paste", handlePaste, true);
      scrollDisposable.dispose();
      changeDisposable.dispose();
      instance.dispose();
      model.dispose();
      delete (host as HTMLDivElement & { __monacoEditor?: monaco.editor.IStandaloneCodeEditor }).__monacoEditor;
      monacoEditorRef.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = monacoEditorRef.current;
    const model = instance?.getModel();
    if (!instance || !model) return;
    if (model.getValue(monaco.editor.EndOfLinePreference.LF) === props.markdown) {
      lastSyncedRef.current = props.markdown;
      return;
    }
    lastSyncedRef.current = props.markdown;
    instance.pushUndoStop();
    instance.executeEdits("external-sync", [
      {
        range: model.getFullModelRange(),
        text: props.markdown,
        forceMoveMarkers: true,
      },
    ]);
    instance.pushUndoStop();
  }, [props.markdown]);

  useImperativeHandle(editorRef, () => {
    function replaceSelection(content: string, separateBlocks = false) {
      const instance = monacoEditorRef.current;
      const model = instance?.getModel();
      if (!instance || !model) return;
      const current = model.getValue(monaco.editor.EndOfLinePreference.LF);
      const selection = instance.getSelection();
      const start = selection ? model.getOffsetAt(selection.getStartPosition()) : current.length;
      const end = selection ? model.getOffsetAt(selection.getEndPosition()) : start;
      const leading = separateBlocks && start > 0 && current[start - 1] !== "\n" ? "\n\n" : "";
      const trailing = separateBlocks && end < current.length && current[end] !== "\n" ? "\n\n" : "";
      const insertion = `${leading}${content}${trailing}`;
      const startPos = model.getPositionAt(start);
      const endPos = model.getPositionAt(end);
      instance.pushUndoStop();
      instance.executeEdits("replace-selection", [
        {
          range: new monaco.Range(startPos.lineNumber, startPos.column, endPos.lineNumber, endPos.column),
          text: insertion,
          forceMoveMarkers: true,
        },
      ]);
      instance.pushUndoStop();
      const caretPos = model.getPositionAt(start + leading.length + content.length);
      instance.setSelection(new monaco.Selection(caretPos.lineNumber, caretPos.column, caretPos.lineNumber, caretPos.column));
      instance.focus();
    }

    return {
      getSelectionOffsets() {
        const instance = monacoEditorRef.current;
        const model = instance?.getModel();
        if (!instance || !model) return { start: 0, end: 0 };
        const selection = instance.getSelection();
        if (!selection) {
          const length = model.getValueLength();
          return { start: length, end: length };
        }
        return {
          start: model.getOffsetAt(selection.getStartPosition()),
          end: model.getOffsetAt(selection.getEndPosition()),
        };
      },
      replaceSelection,
      insertBlock(content: string) {
        replaceSelection(content, true);
      },
      getScrollInfo() {
        const instance = monacoEditorRef.current;
        if (!instance) return { scrollTop: 0, scrollHeight: 0, clientHeight: 0 };
        return {
          scrollTop: instance.getScrollTop(),
          scrollHeight: instance.getScrollHeight(),
          clientHeight: instance.getLayoutInfo().height,
        };
      },
      setScrollTop(scrollTop: number) {
        monacoEditorRef.current?.setScrollTop(scrollTop);
      },
      focus() {
        monacoEditorRef.current?.focus();
      },
    };
  }, []);

  return (
    <section className={`pane editorPane${props.dragActive ? " dragging" : ""}`} aria-label="Markdown 编辑器">
      <div className="paneHeader">
        <span className="paneTitle">Markdown</span>
        <div className="paneTools">{props.toolbar}</div>
      </div>
      <div
        className="editorBody"
        onDragEnterCapture={(event) => {
          if (event.dataTransfer.types.includes("Files")) props.onDragActiveChange(true);
        }}
        onDragOverCapture={(event) => {
          if (event.dataTransfer.types.includes("Files")) event.preventDefault();
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) props.onDragActiveChange(false);
        }}
        onDropCapture={props.onDrop}
      >
        <div ref={hostRef} className="monacoHost" />
        {props.dragActive && <div className="dropHint">松开以添加图片</div>}
      </div>
    </section>
  );
}
