import { useCallback, useMemo, useRef } from "react";
import { EditorPane } from "./components/EditorPane";
import type { MarkdownEditorHandle } from "./components/EditorPane";
import { ImageMenu } from "./components/ImageMenu";
import { PreviewPane } from "./components/PreviewPane";
import { ToastView } from "./components/ToastView";
import { TopBar } from "./components/TopBar";
import { useClipboard } from "./hooks/useClipboard";
import { useDraft } from "./hooks/useDraft";
import { useImageAssets } from "./hooks/useImageAssets";
import { useSyncScroll } from "./hooks/useSyncScroll";
import { useToast } from "./hooks/useToast";
import { getLocalAssetReferences } from "./markdown/assets";
import { buildCopyHtml, buildCopyPlainText, renderMarkdown } from "./markdown/renderMarkdown";
import { defaultTheme } from "./themes/themes";

export default function App() {
  const editorRef = useRef<MarkdownEditorHandle>(null);
  const { toast, notify, dismiss } = useToast();
  const { markdown, setMarkdown, saveState } = useDraft();

  const insertBlock = useCallback(
    (content: string) => {
      if (editorRef.current) {
        editorRef.current.insertBlock(content);
        return;
      }
      setMarkdown((current) => {
        const before = current.length > 0 && current[current.length - 1] !== "\n" ? "\n\n" : "";
        return `${current}${before}${content}`;
      });
    },
    [setMarkdown],
  );

  const images = useImageAssets({ markdown, setMarkdown, insertBlock, notify });
  const bodyHtml = useMemo(() => renderMarkdown(markdown, defaultTheme, images.assetUrls), [markdown, images.assetUrls]);
  const copyHtml = useMemo(() => buildCopyHtml(bodyHtml, defaultTheme), [bodyHtml]);
  const copyPlainText = useMemo(() => buildCopyPlainText(markdown), [markdown]);
  const localImageCount = useMemo(() => getLocalAssetReferences(markdown).length, [markdown]);
  const missingImageCount = images.missingImages.length;
  const clipboard = useClipboard({
    editorRef,
    markdown,
    copyHtml,
    copyPlainText,
    localImageCount,
    missingImageCount,
    addImageFiles: images.addImageFiles,
    notify,
  });
  const scroll = useSyncScroll(editorRef);

  return (
    <div className="app">
      <TopBar
        saveState={saveState}
        copyState={clipboard.copyState}
        canCopy={markdown.trim() !== ""}
        onCopy={() => void clipboard.copyForWechat()}
      />
      <main className="workspace">
        <EditorPane
          editorRef={editorRef}
          markdown={markdown}
          dragActive={images.dragActive}
          toolbar={
            <ImageMenu
              assets={images.referencedAssets}
              missing={images.missingImages}
              urls={images.assetUrls}
              processing={images.processing}
              onAdd={(files) => void images.addImageFiles(files)}
              onImportFolder={(files) => void images.importFiles(files)}
              onCopy={(asset) => void images.copyImage(asset)}
              onDownload={images.downloadImage}
              onRemove={(asset) => void images.removeImage(asset)}
            />
          }
          onChange={setMarkdown}
          onPaste={clipboard.handleEditorPaste}
          onDrop={images.handleDrop}
          onDragActiveChange={images.setDragActive}
          onScroll={scroll.onEditorScroll}
        />
        <PreviewPane
          previewRef={scroll.previewRef}
          bodyHtml={bodyHtml}
          onScroll={scroll.onPreviewScroll}
          onImageClick={images.copyImageById}
        />
      </main>
      <ToastView toast={toast} onDismiss={dismiss} />
    </div>
  );
}
