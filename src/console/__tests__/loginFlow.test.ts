import { describe, expect, it } from "vitest";
import { classifyBeforeMfa, decideOrg, needsConfidentialityAck, orderOrgs } from "../auth/loginFlow";
import { membership } from "./fixtures";

describe("classifyBeforeMfa", () => {
  it("continues when RLS hides rows before aal2 or a console role exists", () => {
    expect(classifyBeforeMfa([])).toBe("continue");
    expect(classifyBeforeMfa([membership({ role: "caregiver" }), membership({ orgId: "o2", role: "coordinator" })])).toBe("continue");
  });

  it("stops caregivers and offboarded staff", () => {
    expect(classifyBeforeMfa([membership({ role: "caregiver" })])).toBe("no_console_role");
    expect(classifyBeforeMfa([membership({ status: "offboarded" })])).toBe("access_revoked");
  });
});

describe("decideOrg", () => {
  const a = membership({ orgId: "a", orgName: "Ankara" });
  const b = membership({ orgId: "b", orgName: "Bursa", memberId: "m2" });

  it("opens the only organization and asks to pick among several", () => {
    expect(decideOrg([a], null)).toEqual({ kind: "open", membership: a });
    expect(decideOrg([a, b], null).kind).toBe("pick");
  });

  it("reopens the preferred organization when it is still valid", () => {
    expect(decideOrg([a, b], "b")).toEqual({ kind: "open", membership: b });
  });

  it("refuses terminated organizations and non-console roles", () => {
    expect(decideOrg([membership({ orgStatus: "terminated" })], null).kind).not.toBe("open");
    expect(decideOrg([membership({ role: "caregiver" })], null).kind).toBe("no_console_role");
    expect(decideOrg([], null).kind).toBe("none");
  });
});

describe("orderOrgs and the pledge", () => {
  it("puts the last used first, then sorts by Turkish name", () => {
    const list = [membership({ orgId: "1", orgName: "Zeytin" }), membership({ orgId: "2", orgName: "Çınar" }), membership({ orgId: "3", orgName: "Defne" })];
    expect(orderOrgs(list, "3", "tr").map((m) => m.orgName)).toEqual(["Defne", "Çınar", "Zeytin"]);
  });

  it("asks for the pledge until it is acknowledged", () => {
    expect(needsConfidentialityAck(membership({ confidentialityAckAt: null }))).toBe(true);
    expect(needsConfidentialityAck(membership())).toBe(false);
  });
});
