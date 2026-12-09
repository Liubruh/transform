import {
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
  useRef,
  useState,
} from "react";
import {
  ArrowRight,
  Check,
  Copy,
  LinkSimple,
  Trash,
  UploadSimple,
} from "@phosphor-icons/react";
import {
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassTabs,
} from "../components/LiquidGlass";
import {
  MAX_FILE_SIZE_BYTES,
  MAX_TEXT_LENGTH,
  type ShareCreateResponse,
  copyToClipboard,
  formatBytes,
  formatDateTime,
  uploadFileWithProgress,
  uploadText,
} from "../lib/api";

type UploadMode = "text" | "file";

interface UploadPageProps {
  onOpenShare: (code: string) => void;
}

const TEXT_EXPIRE_OPTIONS: Array<{ label: string; value: number | null }> = [
  { label: "1h", value: 1 },
  { label: "24h", value: 24 },
  { label: "7d", value: 168 },
  { label: "30d", value: 720 },
  { label: "永久", value: null },
];

const FILE_EXPIRE_OPTIONS: Array<{ label: string; value: number }> = [
  { label: "1h", value: 1 },
  { label: "24h", value: 24 },
  { label: "7d", value: 168 },
  { label: "30d", value: 720 },
];

export function UploadPage({ onOpenShare }: UploadPageProps) {
  const [mode, setMode] = useState<UploadMode>("text");
  const [textContent, setTextContent] = useState("");
  const [textExpireHours, setTextExpireHours] = useState<number | null>(24);
  const [fileExpireHours, setFileExpireHours] = useState<number>(24);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<{
    data: ShareCreateResponse;
    type: UploadMode;
  } | null>(null);

  const [copiedKey, setCopiedKey] = useState<"link" | "code" | null>(null);
  const [jumpCode, setJumpCode] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const shareUrl = createdResult
    ? `${window.location.origin}/s/${createdResult.data.code}`
    : "";

  const handleCopy = async (value: string, key: "link" | "code") => {
    await copyToClipboard(value);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 2000);
  };

  const validateAndSelectFile = (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setErrorMsg(`文件大小超过限制（最大 ${formatBytes(MAX_FILE_SIZE_BYTES)}）`);
      return;
    }
    setSelectedFile(file);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    validateAndSelectFile(e.target.files?.[0]);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    validateAndSelectFile(e.dataTransfer.files?.[0]);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (mode === "text") {
      if (!textContent.trim()) {
        setErrorMsg("请输入要分享的文本内容");
        return;
      }
      if (textContent.length > MAX_TEXT_LENGTH) {
        setErrorMsg(`文本长度不能超过 ${MAX_TEXT_LENGTH.toLocaleString()} 字`);
        return;
      }

      setIsSubmitting(true);
      try {
        const res = await uploadText(textContent, textExpireHours);
        setCreatedResult({ data: res, type: "text" });
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "上传失败");
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!selectedFile) {
      setErrorMsg("请先选择或拖入要上传的文件");
      return;
    }

    setIsSubmitting(true);
    setUploadProgress(0);
    try {
      const res = await uploadFileWithProgress(
        selectedFile,
        fileExpireHours,
        setUploadProgress
      );
      setCreatedResult({ data: res, type: "file" });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "文件上传失败");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setCreatedResult(null);
    setErrorMsg(null);
    setTextContent("");
    setSelectedFile(null);
    setUploadProgress(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="w-full max-w-[600px] mx-auto flex flex-col gap-5">
      <div className="text-center flex flex-col gap-1.5 px-2">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
          创建分享
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          文本或文件直传，接收端仅支持复制与下载
        </p>
      </div>

      <GlassCard elevated className="p-6 sm:p-8 flex flex-col gap-6">
        {createdResult ? (
          <div className="flex flex-col gap-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  {createdResult.type === "text" ? "Text Share" : "File Share"}
                </span>
                <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
                  链接已就绪
                </h2>
              </div>

              <GlassBadge>{formatDateTime(createdResult.data.expires_at)}</GlassBadge>
            </div>

            <div className="rounded-2xl p-5 glass-well flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-[var(--text-muted)]">提取短码</span>
                  <span
                    className="text-2xl sm:text-3xl font-semibold tracking-widest text-[var(--text-primary)]"
                    style={{ fontFamily: "var(--font-mono)" }}
                  >
                    {createdResult.data.code}
                  </span>
                </div>
                <GlassButton
                  variant="secondary"
                  size="sm"
                  onClick={() => handleCopy(createdResult.data.code, "code")}
                >
                  {copiedKey === "code" ? (
                    <>
                      <Check size={14} weight="bold" aria-hidden="true" />
                      <span>已复制</span>
                    </>
                  ) : (
                    <>
                      <Copy size={14} aria-hidden="true" />
                      <span>复制短码</span>
                    </>
                  )}
                </GlassButton>
              </div>

              <div className="h-px bg-[var(--glass-border-outer)]" />

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                  <span className="text-xs text-[var(--text-muted)]">分享链接</span>
                  <div
                    className="text-sm text-[var(--text-primary)] truncate select-all"
                    style={{ fontFamily: "var(--font-mono)" }}
                  >
                    {shareUrl}
                  </div>
                </div>
                <GlassButton
                  variant="primary"
                  size="sm"
                  className="shrink-0"
                  onClick={() => handleCopy(shareUrl, "link")}
                >
                  {copiedKey === "link" ? (
                    <>
                      <Check size={14} weight="bold" aria-hidden="true" />
                      <span>已复制</span>
                    </>
                  ) : (
                    <>
                      <LinkSimple size={14} aria-hidden="true" />
                      <span>复制链接</span>
                    </>
                  )}
                </GlassButton>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
              <GlassButton
                variant="secondary"
                size="lg"
                className="w-full sm:w-auto"
                onClick={handleReset}
              >
                <span>继续分享</span>
              </GlassButton>
              <GlassButton
                variant="primary"
                size="lg"
                className="w-full sm:w-auto"
                onClick={() => onOpenShare(createdResult.data.code)}
              >
                <span>打开接收页</span>
                <ArrowRight size={16} aria-hidden="true" />
              </GlassButton>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <div className="flex items-center justify-between gap-3">
              <GlassTabs
                ariaLabel="选择分享类型"
                value={mode}
                onChange={(next) => {
                  setMode(next);
                  setErrorMsg(null);
                }}
                options={[
                  { value: "text", label: "文本" },
                  { value: "file", label: "文件" },
                ]}
              />

              <span className="text-xs text-[var(--text-muted)] tabular-nums">
                {mode === "text"
                  ? `${textContent.length.toLocaleString()} / ${MAX_TEXT_LENGTH.toLocaleString()}`
                  : `最大 ${formatBytes(MAX_FILE_SIZE_BYTES)}`}
              </span>
            </div>

            {mode === "text" ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="share-text-input" className="sr-only">
                    文本内容
                  </label>
                </div>

                <textarea
                  id="share-text-input"
                  rows={7}
                  value={textContent}
                  onChange={(e) => setTextContent(e.target.value)}
                  maxLength={MAX_TEXT_LENGTH}
                  placeholder="输入或粘贴要分享的文本..."
                  className="w-full rounded-2xl p-4 sm:p-5 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] glass-well resize-y min-h-[180px] transition-colors liquid-focus"
                  style={{ fontFamily: "var(--font-mono)" }}
                />
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <label htmlFor="share-file-input" className="sr-only">
                  选择文件
                </label>

                <input
                  ref={fileInputRef}
                  id="share-file-input"
                  type="file"
                  className="sr-only"
                  onChange={handleFileChange}
                />

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  className={`rounded-2xl p-8 text-center transition-all border border-dashed flex flex-col items-center gap-3 ${
                    isDragging
                      ? "border-[var(--text-primary)] bg-black/5 dark:bg-white/10 scale-[1.01]"
                      : "border-[var(--well-border)] glass-well"
                  }`}
                >
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    拖入文件，或点击选择本地文件
                  </p>
                  <GlassButton
                    variant="secondary"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <UploadSimple size={15} aria-hidden="true" />
                    <span>{selectedFile ? "更换文件" : "选择文件"}</span>
                  </GlassButton>
                </div>

                {selectedFile && (
                  <div className="flex items-center justify-between gap-3 rounded-2xl px-4 py-3 glass-well">
                    <div className="min-w-0 flex flex-col gap-0.5">
                      <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {selectedFile.name}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {formatBytes(selectedFile.size)}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="移除已选文件"
                      onClick={() => {
                        setSelectedFile(null);
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
                      className="p-2 rounded-full text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer transition-colors liquid-focus"
                    >
                      <Trash size={15} aria-hidden="true" />
                    </button>
                  </div>
                )}

                {isSubmitting && (
                  <div className="flex flex-col gap-1.5" aria-live="polite">
                    <div className="flex justify-between text-xs text-[var(--text-secondary)]">
                      <span>正在上传...</span>
                      <span className="tabular-nums">{uploadProgress}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full glass-well overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--text-primary)] transition-[width] duration-150"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="rounded-2xl px-4 py-3 text-xs sm:text-sm text-rose-600 dark:text-rose-300 bg-rose-500/10 border border-rose-500/20"
              >
                {errorMsg}
              </div>
            )}

            {/* Unified Bottom Action Toolbar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
              <div
                className="inline-flex items-center gap-1 p-1 rounded-full glass-well self-start"
                role="group"
                aria-label="有效期"
              >
                {(mode === "text" ? TEXT_EXPIRE_OPTIONS : FILE_EXPIRE_OPTIONS).map(
                  (opt) => {
                    const active =
                      mode === "text"
                        ? textExpireHours === opt.value
                        : fileExpireHours === opt.value;
                    return (
                      <button
                        key={String(opt.value)}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          if (mode === "text") {
                            setTextExpireHours(opt.value);
                          } else if (opt.value !== null) {
                            setFileExpireHours(opt.value);
                          }
                        }}
                        className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-all liquid-focus ${
                          active
                            ? "bg-[var(--lens-bg)] text-[var(--text-primary)] shadow-[var(--lens-shadow)]"
                            : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  }
                )}
              </div>

              <GlassButton
                type="submit"
                variant="primary"
                size="lg"
                disabled={isSubmitting}
                className="w-full sm:w-auto"
              >
                <span>
                  {isSubmitting
                    ? "处理中..."
                    : mode === "text"
                    ? "生成分享"
                    : "上传并分享"}
                </span>
              </GlassButton>
            </div>
          </form>
        )}
      </GlassCard>

      {/* Subtle Bottom Shortcode Bar */}
      <GlassCard className="px-5 py-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const cleaned = jumpCode.trim();
            if (cleaned) onOpenShare(cleaned);
          }}
          className="flex items-center justify-between gap-3"
        >
          <label
            htmlFor="quick-code-jump"
            className="text-xs text-[var(--text-muted)] shrink-0"
          >
            已有短码
          </label>
          <div className="flex items-center gap-2 flex-1 max-w-xs">
            <input
              id="quick-code-jump"
              type="text"
              value={jumpCode}
              onChange={(e) => setJumpCode(e.target.value)}
              placeholder="输入提取码"
              className="w-full h-9 px-3.5 rounded-full text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] glass-well liquid-focus"
              style={{ fontFamily: "var(--font-mono)" }}
            />
            <GlassButton
              type="submit"
              variant="secondary"
              size="sm"
              disabled={!jumpCode.trim()}
            >
              <span>打开</span>
            </GlassButton>
          </div>
        </form>
      </GlassCard>
    </div>
  );
}
