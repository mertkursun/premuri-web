import { describe, expect, it } from "vitest";
import { ORG_ERROR_CODES, toOrgError } from "../services/errors";

describe("toOrgError", () => {
  it.each(ORG_ERROR_CODES)("maps P0001 %s to its code and message key", (code) => {
    expect(toOrgError({ code: "P0001", message: code })).toEqual({ code, messageKey: `errors.org.${code}`, dbCode: "P0001" });
  });

  it("maps an exclusion violation to ORG_SHIFT_OVERLAP", () => {
    expect(toOrgError({ code: "23P01", message: "conflicting key value" }).code).toBe("ORG_SHIFT_OVERLAP");
  });

  it("keeps unknown P0001 messages and other errors generic", () => {
    expect(toOrgError({ code: "P0001", message: "SOMETHING_ELSE" })).toEqual({ code: "UNKNOWN", messageKey: "errors.generic", dbCode: "P0001" });
    expect(toOrgError({ code: "42501", message: "ORG_LAST_OWNER" }).code).toBe("UNKNOWN");
    expect(toOrgError(new Error("boom")).code).toBe("UNKNOWN");
    expect(toOrgError(null)).toEqual({ code: "UNKNOWN", messageKey: "errors.generic", dbCode: null });
  });
});
