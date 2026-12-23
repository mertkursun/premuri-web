import { beforeEach, describe, expect, it, vi } from "vitest";

const eq = vi.fn();
const rpc = vi.fn();
vi.mock("../services/supabase", () => ({
  getSupabase: () => ({ from: () => ({ select: () => ({ eq }) }), rpc }),
}));

const { acknowledgeConfidentiality, fetchMyMemberships, fetchOrgRole, parseMembership, RPC } = await import("../services/orgSession");

const row = {
  id: "m1",
  org_id: "o1",
  role: "manager",
  status: "active",
  confidentiality_ack_at: null,
  organizations: { name: "Sarmaşık", timezone: "Europe/Istanbul", status: "grace" },
};

describe("parseMembership", () => {
  it("reads a row with an embedded organization (object or array)", () => {
    expect(parseMembership(row)).toMatchObject({ memberId: "m1", orgName: "Sarmaşık", role: "manager", orgStatus: "grace", confidentialityAckAt: null });
    expect(parseMembership({ ...row, organizations: [row.organizations] })?.orgName).toBe("Sarmaşık");
  });

  it("drops rows that do not fit", () => {
    expect(parseMembership(null)).toBeNull();
    expect(parseMembership({ ...row, role: "admin" })).toBeNull();
    expect(parseMembership({ ...row, status: "pending" })).toBeNull();
    expect(parseMembership({ ...row, organizations: null })).toBeNull();
  });
});

describe("org session RPCs", () => {
  beforeEach(() => {
    eq.mockReset();
    rpc.mockReset();
  });

  it("returns parsed memberships and skips broken rows", async () => {
    eq.mockResolvedValue({ data: [row, { id: 1 }], error: null });
    const result = await fetchMyMemberships("u1");
    expect(result.ok && result.data.map((m) => m.memberId)).toEqual(["m1"]);
  });

  it("maps database errors to org errors", async () => {
    eq.mockResolvedValue({ data: null, error: { code: "P0001", message: "ORG_SEAT_LIMIT" } });
    const result = await fetchMyMemberships("u1");
    expect(!result.ok && result.error.code).toBe("ORG_SEAT_LIMIT");
  });

  it("calls the PRD-named RPCs", async () => {
    rpc.mockResolvedValueOnce({ data: "coordinator", error: null }).mockResolvedValueOnce({ data: null, error: null });
    expect(await fetchOrgRole("o1")).toEqual({ ok: true, data: "coordinator" });
    expect(rpc).toHaveBeenCalledWith(RPC.orgRole, expect.anything());
    expect(await acknowledgeConfidentiality("o1")).toEqual({ ok: true, data: true });
    expect(rpc).toHaveBeenLastCalledWith(RPC.ackConfidentiality, expect.anything());
  });
});
