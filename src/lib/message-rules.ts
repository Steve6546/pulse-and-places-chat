export const MAX_MESSAGE_WORDS = 100_000;
export const MAX_MESSAGE_BYTES = 8_388_608;
export function validateMessage(content: string): string | null {
  if (!content.trim()) return "اكتب رسالة أولاً";
  if (new TextEncoder().encode(content).length > MAX_MESSAGE_BYTES)
    return "النص يتجاوز حجم ٨ ميغابايت";
  if (content.trim().split(/\s+/u).length > MAX_MESSAGE_WORDS) return "الحد الأقصى ١٠٠٬٠٠٠ كلمة";
  return null;
}
export function validateAvatar(file: Pick<File, "size" | "type">): string | null {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
    return "اختر صورة PNG أو JPEG أو WebP";
  if (file.size > 5 * 1024 * 1024) return "حجم الصورة الأقصى ٥ ميغابايت";
  return null;
}
