import { describe, expect, it } from "vitest";
import { activeItemId, canOpen, menuForRole, pageFor } from "../components/shell/menu";

const ids = (role: Parameters<typeof menuForRole>[0]) => menuForRole(role).map((item) => item.id);

describe("role-based menu", () => {
  it("hides staff, audit and billing from coordinators", () => {
    expect(ids("coordinator")).not.toContain("staff");
    expect(ids("coordinator")).not.toContain("audit");
    expect(ids("coordinator")).not.toContain("billing");
    expect(canOpen("/console/staff", "coordinator")).toBe(false);
  });

  it("lets managers see staff but not billing", () => {
    expect(ids("manager")).toContain("staff");
    expect(canOpen("/console/billing", "manager")).toBe(false);
  });

  it("gives owners everything", () => {
    expect(ids("owner")).toEqual(expect.arrayContaining(["staff", "audit", "billing", "overview", "settings"]));
    expect(canOpen("/console/billing", "owner")).toBe(true);
  });

  it("finds pages and active items", () => {
    expect(pageFor("/console/patients/123").titleKey).toBe("patientDetail");
    expect(pageFor("/console/nope").titleKey).toBe("notFound");
    const items = menuForRole("owner");
    expect(activeItemId(items, "/console/patients", "consent")).toBe("consent");
    expect(activeItemId(items, "/console/patients/9", null)).toBe("patients");
    expect(activeItemId(items, "/console", null)).toBe("overview");
  });
});
