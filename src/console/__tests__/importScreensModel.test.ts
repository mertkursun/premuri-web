import { describe, expect, it, vi } from "vitest";
import { stopKind } from "../lib/import/runModel";
import { firstTab } from "../lib/import/previewModel";
import { sendDrafts, type SendState } from "../lib/import/sendDrafts";
import { INITIAL, wizardReducer } from "../lib/import/wizard";
import { importHref, importRailPath } from "../routes/importPath";
import type { StaffDraft } from "../services/import";

const error = (code: string, dbCode: string | null = null) => ({ code, dbCode }) as Parameters<typeof stopKind>[0];
const draft = (index: number, role: StaffDraft["role"]) => ({ id: `d${index}`, email: `k${index}@example.com`, role }) as StaffDraft;

describe("import screens, pure parts", () => {
  it("tells what may be tried again from what is final", () => {
    expect([error("UNKNOWN"), error("ORG_BUSY"), error("IMPORT_DAILY_LIMIT"), error("NOT_ALLOWED"), error("UNKNOWN", "XX000")].map(stopKind)).toEqual(["lost", "busy", "daily", "final", "final"]);
  });

  it("opens the first tab that has rows", () => {
    expect(firstTab({ error: 0, similar: 2, ready: 5, exists: 0 })).toBe("similar");
    expect(firstTab({ error: 0, similar: 0, ready: 0, exists: 0 })).toBe("ready");
  });

  it("keeps the rail on the list the import fills", () => {
    const rail = (href: string) => importRailPath(href.split("?")[0]!, new URLSearchParams(href.split("?")[1])).path;
    expect(rail(importHref("residents"))).toContain("/residents");
    expect(rail(importHref("staff"))).toContain("/staff");
    expect(rail(importHref("contacts", { for: "facility" }))).toContain("/residents");
    expect(rail("/console/alerts")).toBe("/console/alerts");
  });

  it("a new audience forgets the list chosen before", () => {
    const chosen = wizardReducer(wizardReducer(INITIAL, { type: "audience", audience: "facility" }), { type: "kind", kind: "residents", audience: "facility", facilityId: "f1" });
    expect(chosen).toMatchObject({ step: "file", kind: "residents" });
    expect(wizardReducer({ ...chosen, step: "kind" }, { type: "audience", audience: "home" })).toMatchObject({ audience: "home", kind: null, source: null });
  });

  it("invites role by role in hundreds, syncs after each part and stops at a refusal", async () => {
    const drafts = [...Array.from({ length: 150 }, (_, index) => draft(index, "caregiver")), draft(200, "manager")];
    const invite = vi.fn(async (_role: string, emails: readonly string[]) => ({ ok: true as const, data: { created: emails.length, failed: 0, skippedExisting: 0, skippedInvalid: 0 } }));
    const sync = vi.fn(async () => ({ ok: true as const, data: { sent: 1, draft: 0 } }));
    const seen: SendState[] = [];
    await sendDrafts(drafts, { invite: invite as never, sync }, (state) => seen.push(state));
    expect(invite.mock.calls.map(([, emails]) => emails.length).sort((a, b) => a - b)).toEqual([1, 50, 100]);
    expect(sync).toHaveBeenCalledTimes(3);
    expect(seen.at(-1)).toMatchObject({ status: "ended", done: 151, sent: 151, error: null });
    const refused = vi.fn(async () => ({ ok: false as const, error: error("SEAT_LIMIT") }));
    await sendDrafts(drafts, { invite: refused as never, sync }, (state) => seen.push(state));
    expect(refused).toHaveBeenCalledTimes(1);
    expect(seen.at(-1)).toMatchObject({ status: "ended", done: 0, error: { code: "SEAT_LIMIT" } });
  });
});
