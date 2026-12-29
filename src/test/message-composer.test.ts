import { describe, expect, it } from "vitest";
import { insertText, messageLimitError, messageMetrics } from "@/lib/message-composer";
import { MAX_MESSAGE_BYTES } from "@/lib/message-rules";

describe("message composer helpers", () => {
  it("keeps the full draft when pasting a long insertion", () => {
    const prefix = "start-".repeat(3000);
    const suffix = "-end".repeat(3000);
    const pasted = "x".repeat(20000);
    const draft = prefix + suffix;
    const result = insertText(draft, pasted, prefix.length, prefix.length);
    expect(result).toBe(prefix + pasted + suffix);
    expect(result.length).toBe(draft.length + pasted.length);
  });

  it("counts words and bytes without mutating the text", () => {
    const text = "مرحبا بك في نبض\nسطر جديد";
    expect(messageMetrics(text)).toEqual({
      characters: text.length,
      words: 6,
      bytes: new TextEncoder().encode(text).length,
    });
  });

  it("accepts very long drafts and rejects only the hard ceiling", () => {
    expect(messageLimitError("   ")).toContain("اكتب");
    expect(messageLimitError("a".repeat(700_001))).toBeNull();
    expect(
      messageLimitError("x", {
        characters: 1,
        words: 1,
        bytes: MAX_MESSAGE_BYTES + 1,
      }),
    ).toContain("٢٤");
  });
});
