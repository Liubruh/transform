export type ShareType = "text" | "files";

export interface ShareCreateResponse {
  code: string;
  expires_at: string | null;
}

export interface ShareInfo {
  code: string;
  item_type: ShareType;
  text_content: string | null;
  original_filename: string | null;
  mime_type: string | null;
  file_size: number | null;
  created_at: string;
  expires_at: string | null;
}

export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50MB matching backend config.py
export const MAX_TEXT_LENGTH = 500_000; // 500,000 chars matching backend schemas.py

export const SAFE_INLINE_MIMES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "text/plain",
]);

const API_BASE = import.meta.env.VITE_API_BASE ?? "/api";

function extractErrorMessage(data: unknown, fallback: string): string {
  if (data && typeof data === "object" && "detail" in data) {
    const detail = (data as { detail: unknown }).detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0];
      if (first && typeof first === "object" && "msg" in first) {
        return String((first as { msg: unknown }).msg);
      }
    }
  }
  return fallback;
}

export async function uploadText(
  content: string,
  expireHours: number | null
): Promise<ShareCreateResponse> {
  const res = await fetch(`${API_BASE}/upload/text`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      content,
      expire_hours: expireHours,
    }),
  });

  if (!res.ok) {
    let payload: unknown = null;
    try {
      payload = await res.json();
    } catch {
      // ignore parse failure
    }
    throw new Error(extractErrorMessage(payload, `上传失败 (${res.status})`));
  }

  return (await res.json()) as ShareCreateResponse;
}

export function uploadFileWithProgress(
  file: File,
  expireHours: number | null,
  onProgress?: (percent: number) => void
): Promise<ShareCreateResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE}/upload/file`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      let parsed: unknown = null;
      try {
        parsed = JSON.parse(xhr.responseText);
      } catch {
        // ignore
      }
      if (xhr.status >= 200 && xhr.status < 300 && parsed) {
        resolve(parsed as ShareCreateResponse);
      } else {
        reject(new Error(extractErrorMessage(parsed, `文件上传失败 (${xhr.status})`)));
      }
    };

    xhr.onerror = () => {
      reject(new Error("网络连接失败，请确认后端服务已启动"));
    };

    const formData = new FormData();
    formData.append("file", file);
    if (expireHours !== null) {
      formData.append("expire_hours", String(expireHours));
    }

    xhr.send(formData);
  });
}

export async function getShareInfo(code: string): Promise<ShareInfo> {
  const res = await fetch(`${API_BASE}/share/${encodeURIComponent(code)}`);
  if (!res.ok) {
    let payload: unknown = null;
    try {
      payload = await res.json();
    } catch {
      // ignore
    }
    throw new Error(
      extractErrorMessage(
        payload,
        res.status === 404 ? "分享不存在或已过期" : `获取分享失败 (${res.status})`
      )
    );
  }
  return (await res.json()) as ShareInfo;
}

export function getRawFileUrl(code: string, download = false): string {
  const base = `${API_BASE}/raw/${encodeURIComponent(code)}`;
  return download ? `${base}?download=true` : base;
}

export async function fetchRawText(code: string): Promise<string> {
  const res = await fetch(getRawFileUrl(code, false));
  if (!res.ok) {
    throw new Error(`无法读取文本内容 (${res.status})`);
  }
  return await res.text();
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) {
    return "未知大小";
  }
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "永久有效";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/**
 * Copy text to clipboard with timeout-protected fallback so UI feedback never stalls.
 */
export async function copyToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    try {
      await Promise.race([
        navigator.clipboard.writeText(text),
        new Promise<never>((_, reject) =>
          window.setTimeout(() => reject(new Error("Clipboard timeout")), 350)
        ),
      ]);
      return;
    } catch {
      // Fallback below
    }
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);
}
