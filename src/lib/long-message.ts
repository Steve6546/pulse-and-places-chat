export type LongBodyMeta = {
  path: string;
  bytes: number;
  chars: number;
  words: number;
};

export const LONG_BODY_MIME = "text/x-nexus-long-message";
export const LONG_BODY_FILE_NAME = "Nexus long message.txt";
export const LONG_BODY_PREVIEW_CHARS = 40_000;

const PREFIX = "[[nexus-long:v1]]";

export function encodeLongBody(meta: LongBodyMeta, preview: string): string {
  return `${PREFIX}${JSON.stringify(meta)}\n${preview.slice(0, LONG_BODY_PREVIEW_CHARS)}`;
}

export function parseLongBody(content: string): {
  text: string;
  longBody: LongBodyMeta | null;
} {
  if (!content.startsWith(PREFIX)) return { text: content, longBody: null };
  const newline = content.indexOf("\n");
  const raw = content.slice(PREFIX.length, newline === -1 ? content.length : newline);
  try {
    const parsed = JSON.parse(raw) as Partial<LongBodyMeta>;
    if (
      typeof parsed.path !== "string" ||
      !/^[0-9a-f-]{36}\//i.test(parsed.path) ||
      typeof parsed.bytes !== "number" ||
      typeof parsed.chars !== "number" ||
      typeof parsed.words !== "number"
    ) {
      return { text: content, longBody: null };
    }
    return {
      text: content.slice(newline === -1 ? content.length : newline + 1),
      longBody: {
        path: parsed.path,
        bytes: parsed.bytes,
        chars: parsed.chars,
        words: parsed.words,
      },
    };
  } catch {
    return { text: content, longBody: null };
  }
}

export function textPreview(content: string): string {
  return parseLongBody(content).text;
}
