import { describe, expect, it } from "vitest";
import { normalizeCode, parseCount } from "../routes/codes/model";

describe("store codes", () => {
  it("keeps only what Apple takes in a custom code", () => {
    expect(normalizeCode("pre muri-30!")).toBe("PREMURI30");
  });

  it("reads a count inside the limits", () => {
    expect(parseCount("500")).toBe(500);
    expect(parseCount("0")).toBeNull();
    expect(parseCount("25001")).toBeNull();
    expect(parseCount("1,5")).toBeNull();
  });
});
