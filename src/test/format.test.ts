import { describe, expect, it } from "vitest";
import { formatMessageTime, normalizeChannelName } from "@/lib/format";

describe("formatMessageTime", () => {
  it("shows only time for today", () => {
    const now = new Date(2026, 10, 29, 15, 0);
    expect(formatMessageTime(new Date(2026, 10, 29, 9, 5).toISOString(), now)).toBe("09:05");
  });
  it("uses DD/MM/YYYY for older days", () => {
    const now = new Date(2026, 10, 29, 15, 0);
    expect(formatMessageTime(new Date(2026, 0, 3, 18, 30).toISOString(), now)).toBe(
      "03/01/2026 18:30",
    );
  });
});

describe("normalizeChannelName", () => {
  it("dashes spaces and lowercases", () => {
    expect(normalizeChannelName("  General  Chat ")).toBe("general-chat");
  });
});
