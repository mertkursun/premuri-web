import { describe, expect, it } from "vitest";
import { toAuthFailure } from "../services/authErrors";
import { ConsoleConfigError } from "../services/supabase";

describe("toAuthFailure", () => {
  it("maps Supabase auth codes", () => {
    expect(toAuthFailure({ code: "invalid_credentials" })).toBe("invalid_credentials");
    expect(toAuthFailure({ code: "mfa_verification_failed" })).toBe("wrong_code");
    expect(toAuthFailure({ code: "mfa_recovery_codes_enroll_not_enabled" })).toBe("recovery_unavailable");
    expect(toAuthFailure({ code: "otp_expired" })).toBe("link_expired");
  });

  it("treats HTTP 429 as a rate limit and a failed fetch as offline", () => {
    expect(toAuthFailure({ status: 429 })).toBe("rate_limited");
    expect(toAuthFailure(new TypeError("Failed to fetch"))).toBe("network");
  });

  it("reports a missing build configuration and unknown errors", () => {
    expect(toAuthFailure(new ConsoleConfigError())).toBe("config");
    expect(toAuthFailure({ code: "something_new" })).toBe("unknown");
  });
});
