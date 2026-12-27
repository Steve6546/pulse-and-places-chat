import { MAX_MESSAGE_BYTES, MAX_MESSAGE_WORDS, validateMessage } from "./message-rules";

/** Keep long drafts in memory rather than truncating the controlled textarea. */
export const COMPOSER_COMPACT_LIMIT = 12000;

export function messageMetrics(content: string): {
  characters: number;
  words: number;
  bytes: number;
} {
  const trimmed = content.trim();
  return {
    characters: content.length,
    words: trimmed ? trimmed.split(/\s+/u).length : 0,
    bytes: new TextEncoder().encode(content).length,
  };
}

export function messageLimitError(content: string): string | null {
  if (!content.trim()) return "اكتب رسالة أولاً";
  if (content.length > 700000) return "النص طويل جداً على ذاكرة المتصفح؛ قسّمه إلى رسائل متتابعة";
  const { bytes, words } = messageMetrics(content);
  if (bytes > MAX_MESSAGE_BYTES) return "النص يتجاوز حجم ٨ ميغابايت";
  if (words > MAX_MESSAGE_WORDS) return "الحد الأقصى ١٠٠٬٠٠٠ كلمة";
  return validateMessage(content);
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

/** Copy text even when the preview iframe lacks clipboard-write permission. */
export async function copyToClipboard(content: string): Promise<void> {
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
