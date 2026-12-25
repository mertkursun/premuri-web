import type { OrgMembership } from "../types/org";

export function membership(overrides: Partial<OrgMembership> = {}): OrgMembership {
  return {
    memberId: "m1",
    orgId: "o1",
    orgName: "Sarmaşık Evde Bakım",
    orgStatus: "active",
    timezone: "Europe/Istanbul",
    role: "owner",
    status: "active",
    confidentialityAckAt: "2026-12-01T09:00:00Z",
    isDemo: false,
    demoResetsAt: null,
    logoPath: null,
    ...overrides,
  };
}
