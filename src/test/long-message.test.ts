import { describe, expect, it } from "vitest";
import { encodeLongBody, parseLongBody, textPreview } from "@/lib/long-message";

describe("long message envelopes", () => {
  it("round-trips metadata without changing the preview", () => {
    const meta = {
      path: "11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222222.txt",
      bytes: 12_345,
      chars: 6_789,
      words: 1_234,
    };
    const encoded = encodeLongBody(meta, "first line\nsecond line");
    expect(parseLongBody(encoded)).toEqual({
      text: "first line\nsecond line",
      longBody: meta,
    });
    expect(textPreview(encoded)).toBe("first line\nsecond line");
  });

  it("leaves ordinary messages untouched", () => {
    expect(parseLongBody("hello [[nexus-long:v1]] world")).toEqual({
      text: "hello [[nexus-long:v1]] world",
      longBody: null,
    });
  });

  it("ignores malformed envelopes", () => {
    expect(parseLongBody("[[nexus-long:v1]]not-json\nbody").longBody).toBeNull();
  });
});
