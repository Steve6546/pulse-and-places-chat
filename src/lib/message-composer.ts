import {
  MAX_MESSAGE_BYTES,
  MAX_MESSAGE_WORDS,
  messageMetrics,
  validateMessage,
} from "./message-rules";

export { messageMetrics };

/** Keep long drafts in memory rather than truncating the controlled textarea. */
export const COMPOSER_COMPACT_LIMIT = 12000;

export function messageLimitError(
  content: string,
  metrics = messageMetrics(content),
): string | null {
  if (!content.trim()) return "اكتب رسالة أولاً";
  if (metrics.bytes > MAX_MESSAGE_BYTES) return "النص يتجاوز حجم ٢٤ ميغابايت";
  if (metrics.words > MAX_MESSAGE_WORDS) return "الحد الأقصى ٢ مليون كلمة";
  return validateMessage(content, metrics);
}

/** Insert clipboard content without dropping any part of the existing draft. */
export function insertText(draft: string, insertion: string, start: number, end: number): string {
  const from = Math.max(0, Math.min(start, draft.length));
  const to = Math.max(from, Math.min(end, draft.length));
  return draft.slice(0, from) + insertion + draft.slice(to);
}

export async function copyMessageText(
  message: { content: string; content_length: number; id: string; direct?: boolean },
  loadFull: (id: string, direct: boolean) => Promise<string>,
): Promise<void> {
  const content =
    message.content_length > message.content.length
      ? await loadFull(message.id, message.direct ?? false)
      : message.content;
  await navigator.clipboard.writeText(content);
}

export const MAX_CLIPBOARD_CHARS = 500_000;

/** Copy text even when the preview iframe lacks clipboard-write permission. */
export async function copyToClipboard(content: string): Promise<void> {
  if (content.length > MAX_CLIPBOARD_CHARS) throw new Error("text too large for clipboard");
  try {
    await navigator.clipboard.writeText(content);
  } catch {
    const input = document.createElement("textarea");
    input.value = content;
    input.setAttribute("readonly", "");
    input.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;";
    document.body.append(input);
    input.select();
    const copied = document.execCommand("copy");
    input.remove();
    if (!copied) throw new Error("clipboard unavailable");
  }
}

export function downloadTextFile(content: string, fileName: string): void {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
