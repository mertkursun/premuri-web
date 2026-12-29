import { describe, expect, it } from "vitest";
import { normalizeCode, offerPurpose, parseCount } from "../routes/codes/model";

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

  it("says who a gift pool offer is for, and nothing about other offers", () => {
    expect(offerPurpose("ref_welcome")).toEqual({ kind: "welcome", order: 1 });
    expect(offerPurpose("ref_new_3")).toEqual({ kind: "inviterNew", order: 3 });
    expect(offerPurpose("ref_act_proy_2")).toEqual({ kind: "inviterActive", order: 2 });
    expect(offerPurpose("yaz_kampanyasi")).toBeNull();
  });
});
