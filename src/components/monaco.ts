import "monaco-editor/editor/browser/coreCommands";
import "monaco-editor/features/bracketMatching/register";
import "monaco-editor/features/caretOperations/register";
import "monaco-editor/features/clipboard/register";
import "monaco-editor/features/codeEditor/register";
import "monaco-editor/features/codicon/register";
import "monaco-editor/features/comment/register";
import "monaco-editor/features/contextmenu/register";
import "monaco-editor/features/cursorUndo/register";
import "monaco-editor/features/dnd/register";
import "monaco-editor/features/find/register";
import "monaco-editor/features/folding/register";
import "monaco-editor/features/indentation/register";
import "monaco-editor/features/lineSelection/register";
import "monaco-editor/features/linesOperations/register";
import "monaco-editor/features/links/register";
import "monaco-editor/features/multicursor/register";
import "monaco-editor/features/placeholderText/register";
import "monaco-editor/features/smartSelect/register";
import "monaco-editor/features/wordHighlighter/register";
import "monaco-editor/features/wordOperations/register";
import "monaco-editor/features/wordPartOperations/register";
import "monaco-editor/languages/definitions/markdown/register";

import * as monaco from "monaco-editor/editor";
import EditorWorker from "monaco-editor/editor/editor.worker?worker";

const globalScope = globalThis as typeof globalThis & { MonacoEnvironment?: monaco.Environment };

if (!globalScope.MonacoEnvironment) {
  globalScope.MonacoEnvironment = {
    getWorker() {
      return new EditorWorker();
    },
  };
}

export const MONACO_THEME_NAME = "wechat-md-light";

monaco.editor.defineTheme(MONACO_THEME_NAME, {
  base: "vs",
  inherit: true,
  rules: [],
  colors: {
    "editor.background": "#ffffff",
    "editor.foreground": "#1f1f1f",
    "editor.selectionBackground": "#cce4f7",
    "editor.inactiveSelectionBackground": "#e5f1fb",
    "editor.lineHighlightBackground": "#f8fafc",
    "editorLineNumber.foreground": "#a0a0a0",
    "editorLineNumber.activeForeground": "#424242",
    "editorCursor.foreground": "#0078d4",
    "editorGutter.background": "#ffffff",
  },
});

export { monaco };
