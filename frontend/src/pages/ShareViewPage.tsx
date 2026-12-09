import { useEffect, useState } from "react";
import { ArrowSquareOut, Check, Copy, DownloadSimple } from "@phosphor-icons/react";
import { GlassButton, GlassCard } from "../components/LiquidGlass";
import {
  SAFE_INLINE_MIMES,
  type ShareInfo,
  copyToClipboard,
  fetchRawText,
  formatBytes,
  getRawFileUrl,
  getShareInfo,
} from "../lib/api";

interface ShareViewPageProps {
  code: string;
}

export function ShareViewPage({ code }: ShareViewPageProps) {
  const [share, setShare] = useState<ShareInfo | null>(null);
  const [rawTextPreview, setRawTextPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    setShare(null);
    setRawTextPreview(null);

    getShareInfo(code)
      .then(async (info) => {
        if (!active) return;
        setShare(info);

        if (info.item_type === "files" && info.mime_type === "text/plain") {
          try {
            const text = await fetchRawText(info.code);
            if (active) setRawTextPreview(text);
          } catch {
            // preview optional
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : "分享不存在或已过期");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [code]);

  const copyText = async (text: string) => {
    await copyToClipboard(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const downloadTextAsFile = (text: string, filename: string) => {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="w-full max-w-[600px] mx-auto">
        <GlassCard elevated className="p-6 sm:p-8 flex flex-col gap-5">
          <div className="h-36 w-full rounded-2xl bg-black/5 dark:bg-white/5 animate-pulse" />
          <div className="flex justify-end gap-3">
            <div className="h-11 w-28 rounded-full bg-black/5 dark:bg-white/5 animate-pulse" />
            <div className="h-11 w-32 rounded-full bg-black/5 dark:bg-white/5 animate-pulse" />
          </div>
        </GlassCard>
      </div>
    );
  }

  if (errorMsg || !share) {
    return (
      <div className="w-full max-w-md mx-auto">
        <GlassCard elevated className="p-8 sm:p-10 text-center flex flex-col gap-2">
          <h1 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
            内容不可用
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {errorMsg || "该分享链接不存在或已过期。"}
          </p>
        </GlassCard>
      </div>
    );
  }

  const isTextShare = share.item_type === "text";
  const textBody = share.text_content ?? "";
  const canInlinePreview =
    share.item_type === "files" &&
    Boolean(share.mime_type && SAFE_INLINE_MIMES.has(share.mime_type));

  return (
    <div className="w-full max-w-[600px] mx-auto">
      <GlassCard elevated className="p-6 sm:p-8 flex flex-col gap-6">
        {isTextShare ? (
          <>
            <pre
              className="w-full min-h-[120px] max-h-[520px] overflow-auto rounded-2xl p-5 text-sm leading-relaxed text-[var(--text-primary)] glass-well whitespace-pre-wrap break-words select-text"
              style={{ fontFamily: "var(--font-mono)" }}
            >
              {textBody}
            </pre>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3">
              <GlassButton
                variant="secondary"
                size="lg"
                className="w-full sm:w-auto"
                onClick={() =>
                  downloadTextAsFile(textBody, `share-${share.code}.txt`)
                }
              >
                <DownloadSimple size={16} aria-hidden="true" />
                <span>下载文本</span>
              </GlassButton>

              <GlassButton
                variant="primary"
                size="lg"
                className="w-full sm:w-auto"
                onClick={() => copyText(textBody)}
              >
                {copied ? (
                  <>
                    <Check size={16} weight="bold" aria-hidden="true" />
                    <span>已复制</span>
                  </>
                ) : (
                  <>
                    <Copy size={16} aria-hidden="true" />
                    <span>复制文本</span>
                  </>
                )}
              </GlassButton>
            </div>
          </>
        ) : (
          <>
            <div className="rounded-2xl p-5 glass-well flex flex-col gap-1.5">
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-[var(--text-primary)] break-all">
                {share.original_filename || `file-${share.code}`}
              </h1>
              {(share.file_size !== null || share.mime_type) && (
                <p className="text-xs text-[var(--text-muted)]">
                  {[
                    share.file_size !== null ? formatBytes(share.file_size) : null,
                    share.mime_type,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </div>

            {share.mime_type?.startsWith("image/") && (
              <div className="rounded-2xl overflow-hidden glass-well p-3 flex items-center justify-center">
                <img
                  src={getRawFileUrl(share.code, false)}
                  alt={share.original_filename || "分享图片"}
                  className="max-h-[460px] w-auto rounded-xl object-contain"
                />
              </div>
            )}

            {share.mime_type === "application/pdf" && (
              <div className="rounded-2xl overflow-hidden glass-well">
                <iframe
                  title={share.original_filename || "PDF 预览"}
                  src={getRawFileUrl(share.code, false)}
                  className="w-full h-[460px] border-0"
                />
              </div>
            )}

            {share.mime_type === "text/plain" && rawTextPreview !== null && (
              <pre
                className="w-full min-h-[120px] max-h-[400px] overflow-auto rounded-2xl p-5 text-sm leading-relaxed text-[var(--text-primary)] glass-well whitespace-pre-wrap break-words select-text"
                style={{ fontFamily: "var(--font-mono)" }}
              >
                {rawTextPreview}
              </pre>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3">
              {share.mime_type === "text/plain" && rawTextPreview !== null && (
                <GlassButton
                  variant="secondary"
                  size="lg"
                  className="w-full sm:w-auto"
                  onClick={() => copyText(rawTextPreview)}
                >
                  {copied ? (
                    <>
                      <Check size={16} weight="bold" aria-hidden="true" />
                      <span>已复制</span>
                    </>
                  ) : (
                    <>
                      <Copy size={16} aria-hidden="true" />
                      <span>复制文本</span>
                    </>
                  )}
                </GlassButton>
              )}

              {canInlinePreview && (
                <a
                  href={getRawFileUrl(share.code, false)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 h-11 px-5 text-sm font-medium rounded-full liquid-glass-subtle text-[var(--text-primary)] shadow-[0_4px_14px_-4px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.6)] hover:bg-white/65 dark:hover:bg-white/14 liquid-press liquid-sheen liquid-focus no-underline w-full sm:w-auto"
                >
                  <ArrowSquareOut size={16} aria-hidden="true" />
                  <span>新窗口打开</span>
                </a>
              )}

              <a
                href={getRawFileUrl(share.code, true)}
                download={share.original_filename || undefined}
                className="inline-flex items-center justify-center gap-2 h-11 px-6 text-sm font-medium rounded-full bg-[var(--btn-primary-bg)] hover:bg-[var(--btn-primary-hover)] text-[var(--btn-primary-text)] border border-[var(--btn-primary-border)] shadow-[var(--btn-primary-shadow)] liquid-press liquid-sheen liquid-focus no-underline w-full sm:w-auto"
              >
                <DownloadSimple size={16} aria-hidden="true" />
                <span>下载文件</span>
              </a>
            </div>
          </>
        )}
      </GlassCard>
    </div>
  );
}
