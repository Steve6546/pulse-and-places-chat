import { describe, expect, it } from "vitest";
import { validateMessage, validateAvatar } from "@/lib/message-rules";
describe("long message rules", () => {
  it("accepts exactly 100,000 Arabic words", () =>
    expect(validateMessage(Array(100_000).fill("كلمة").join(" "))).toBeNull());
  it("rejects more than 100,000 words", () =>
    expect(validateMessage(Array(100_001).fill("كلمة").join(" "))).not.toBeNull());
  it("rejects empty text", () => expect(validateMessage(" \n ")).not.toBeNull());
  it("enforces the byte budget independently of words", () =>
    expect(validateMessage("س".repeat(4_194_305))).not.toBeNull());
});
describe("avatar rules", () => {
  it("accepts supported images at 5 MB", () =>
    expect(validateAvatar({ type: "image/png", size: 5 * 1024 * 1024 })).toBeNull());
  it("rejects oversized images", () =>
    expect(validateAvatar({ type: "image/png", size: 5 * 1024 * 1024 + 1 })).not.toBeNull());
  it("rejects non-image content", () =>
    expect(validateAvatar({ type: "text/html", size: 12 })).not.toBeNull());
});
