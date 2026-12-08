import { useState } from "react";
import type { RefObject } from "react";
import type { MarkdownEditorHandle } from "../components/EditorPane";
import { findCodeBlockAtPosition } from "../markdown/codeBlock";
import { convertPastedHtml } from "../markdown/pasteConverter";
import { detectPasteContent } from "../markdown/pasteDetector";
import type { Notify } from "./useToast";

type UseClipboardOptions = {
  editorRef: RefObject<MarkdownEditorHandle | null>;
  markdown: string;
  copyHtml: string;
  copyPlainText: string;
  localImageCount: number;
  missingImageCount: number;
  addImageFiles: (files: File[]) => Promise<void>;
  notify: Notify;
};

export type CopyState = "idle" | "copied";

export function useClipboard({
  editorRef,
  markdown,
  copyHtml,
  copyPlainText,
  localImageCount,
  missingImageCount,
  addImageFiles,
  notify,
}: UseClipboardOptions) {
  const [copyState, setCopyState] = useState<CopyState>("idle");

  async function copyForWechat() {
    try {
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard.write) {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": new Blob([copyHtml], { type: "text/html" }),
            "text/plain": new Blob([copyPlainText], { type: "text/plain" }),
          }),
        ]);
      } else {
        await navigator.clipboard.writeText(copyPlainText);
      }
    } catch {
      try {
        await navigator.clipboard.writeText(copyPlainText);
        notify("浏览器不允许写入富文本，已复制为纯文本", "warning");
      } catch {
        notify("复制失败：浏览器拒绝访问剪贴板", "error");
        return;
      }
    }
    setCopyState("copied");
    window.setTimeout(() => setCopyState("idle"), 1800);
    if (missingImageCount) notify(`已复制。其中 ${missingImageCount} 张本地图片尚未匹配到文件，已以文件名占位。`, "warning", 8000);
    else if (localImageCount)
      notify(
        `已复制。其中 ${localImageCount} 张本地图片以 ID 占位：点击预览中的图片（或「图片」菜单中的「复制」），再到公众号里选中对应占位块粘贴即可替换。`,
        "warning",
        8000,
      );
    else notify("已复制，去公众号编辑器粘贴即可", "success");
  }

  function handleEditorPaste(event: ClipboardEvent) {
    const clipboardData = event.clipboardData;
    if (!clipboardData) return;
    const plainText = clipboardData.getData("text/plain");
    const html = clipboardData.getData("text/html");
    const imageFiles = Array.from(clipboardData.items)
      .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
      .map((item) => item.getAsFile())
      .filter((file): file is File => Boolean(file));
    if (!plainText.trim() && !html.trim() && imageFiles.length) {
      event.preventDefault();
      event.stopPropagation();
      void addImageFiles(imageFiles);
      return;
    }

    const selectionStart = editorRef.current?.getSelectionOffsets().start ?? 0;
    if (plainText && findCodeBlockAtPosition(markdown, selectionStart)) {
      event.preventDefault();
      event.stopPropagation();
      editorRef.current?.replaceSelection(plainText.replace(/\r\n?/g, "\n"), false);
      return;
    }

    const detection = detectPasteContent(plainText, html);
    if (detection.type === "markdown" || detection.type === "plain-text") return;

    const converted = convertPastedHtml(html);
    const content = converted.markdown || plainText;
    if (!content) return;
    event.preventDefault();
    event.stopPropagation();
    editorRef.current?.replaceSelection(content, content.includes("\n"));
    const prefix = detection.type === "word" ? "已将 Word 内容转换为 Markdown" : "已将富文本转换为 Markdown";
    if (converted.localImages)
      notify(`${prefix}。${converted.localImages} 张本地图片待匹配：把图片或所在文件夹拖进编辑区即可`, "warning", 8000);
    else notify(`${prefix}${converted.skippedImages ? `，${converted.skippedImages} 张本地图片需重新添加` : ""}`, "info", 3600);
  }

  return { copyState, copyForWechat, handleEditorPaste };
}
