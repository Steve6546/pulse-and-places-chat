import { describe, expect, it } from "vitest";
import {
  MAX_MESSAGE_BYTES,
  MAX_MESSAGE_WORDS,
  countWords,
  validateAvatar,
  validateMessage,
} from "@/lib/message-rules";

describe("long message rules", () => {
  it("accepts 200,000 Arabic words", () =>
    expect(validateMessage(Array(200_000).fill("كلمة").join(" "))).toBeNull());
  it("accepts up to the two-million-word ceiling", () =>
    expect(
      validateMessage("x", {
        characters: 1,
        words: MAX_MESSAGE_WORDS,
        bytes: 1,
      }),
    ).toBeNull());
  it("rejects more than the word ceiling", () =>
    expect(
      validateMessage("x", {
        characters: 1,
        words: MAX_MESSAGE_WORDS + 1,
        bytes: 1,
      }),
    ).not.toBeNull());
  it("rejects empty text", () => expect(validateMessage(" \n ")).not.toBeNull());
  it("enforces the byte budget independently of words", () =>
    expect(
      validateMessage("x", {
        characters: 1,
        words: 1,
        bytes: MAX_MESSAGE_BYTES + 1,
      }),
    ).not.toBeNull());
  it("counts words across newlines without splitting the string", () => {
    expect(countWords("one\ntwo\tthree  four")).toBe(4);
    expect(countWords("   ")).toBe(0);
  });
});

describe("avatar rules", () => {
  it("accepts supported images at 5 MB", () =>
    expect(validateAvatar({ type: "image/png", size: 5 * 1024 * 1024 })).toBeNull());
  it("rejects oversized images", () =>
    expect(validateAvatar({ type: "image/png", size: 5 * 1024 * 1024 + 1 })).not.toBeNull());
  it("rejects non-image content", () =>
    expect(validateAvatar({ type: "text/html", size: 12 })).not.toBeNull());
});
