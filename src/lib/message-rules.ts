export const MAX_MESSAGE_WORDS = 2_000_000;
export const MAX_MESSAGE_BYTES = 24 * 1024 * 1024;
export const INLINE_MESSAGE_WORDS = 90_000;
export const INLINE_MESSAGE_BYTES = 1_500_000;

export type MessageMetrics = { characters: number; words: number; bytes: number };

function isWhitespace(code: number): boolean {
  return (
    code === 32 ||
    (code >= 9 && code <= 13) ||
    code === 160 ||
    (code >= 0x2000 && code <= 0x200a) ||
    code === 0x2028 ||
    code === 0x2029 ||
    code === 0x202f ||
    code === 0x205f ||
    code === 0x3000 ||
    code === 0xfeff
  );
}

export function countWords(content: string): number {
  let count = 0;
  let inWord = false;
  for (let index = 0; index < content.length; index += 1) {
    if (isWhitespace(content.charCodeAt(index))) {
      inWord = false;
    } else if (!inWord) {
      count += 1;
      inWord = true;
    }
  }
  return count;
}

export function messageMetrics(content: string): MessageMetrics {
  return {
    characters: content.length,
    words: countWords(content),
    bytes: new TextEncoder().encode(content).length,
  };
}

export function shouldStoreMessageBody(
  content: string,
  metrics: MessageMetrics = messageMetrics(content),
): boolean {
  return metrics.bytes > INLINE_MESSAGE_BYTES || metrics.words > INLINE_MESSAGE_WORDS;
}

export function validateMessage(
  content: string,
  metrics: MessageMetrics = messageMetrics(content),
): string | null {
  if (!content.trim()) return "اكتب رسالة أولاً";
  if (metrics.bytes > MAX_MESSAGE_BYTES) return "النص يتجاوز حجم ٢٤ ميغابايت";
  if (metrics.words > MAX_MESSAGE_WORDS) return "الحد الأقصى ٢ مليون كلمة";
  return null;
}

export function validateAvatar(file: Pick<File, "size" | "type">): string | null {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
    return "اختر صورة PNG أو JPEG أو WebP";
  if (file.size > 5 * 1024 * 1024) return "حجم الصورة الأقصى ٥ ميغابايت";
  return null;
}
