/** QA round (G51), gap plan G23 (P11, P12): where the rows of the bell lead, and what is still missing. */
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake } from "./fakeSupabase";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole } = await import("./renderConsole");
const { clearFlash } = await import("../hooks/flash");

const delivery = (id: string, kind: string) => ({ id, kind, alert_id: null, alert_count: 2, step: 1, channel: "email", status: "sent", sent_at: new Date(Date.now() - 60_000).toISOString() });

beforeEach(() => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.rpcs.console_my_deliveries = () => ({ unread: 0, rows: [delivery("1", "consent_change"), delivery("2", "invite_expiring"), delivery("3", "contract_ending"), delivery("4", "stock_low")] });
});

afterEach(() => {
  cleanup();
  clearFlash();
});

async function openBell(role: "owner" | "coordinator") {
  await renderConsole("/console", role);
  fireEvent.click(await screen.findByRole("button", { name: /^Bildirimler/ }));
  const box = await screen.findByRole("dialog", { name: "Bildirimler" });
  await within(box).findAllByRole("listitem");
  return box;
}

const hrefs = (box: HTMLElement) => within(box).getAllByRole("listitem").map((row) => row.querySelector("a")?.getAttribute("href") ?? null);

describe("summary rows without an alert", () => {
  it("lead the owner to the page of each summary", async () => {
    expect(hrefs(await openBell("owner"))).toEqual(["/console?view=consent", "/console/staff", "/console/billing", "/console/alerts"]);
  });

  it("offer a coordinator no link to a page that role cannot open", async () => {
    const [consent, staff, billing, alerts] = hrefs(await openBell("coordinator"));
    expect(billing).toBeNull();
    expect(alerts).toBe("/console/alerts");
    expect([consent, staff]).not.toContain("/console/billing");
  });

  it("shows a coordinator no link to the list of all sends", async () => {
    const box = await openBell("coordinator");
    expect(within(box).queryByRole("link", { name: /Tüm gönderimler/ })).toBeNull();
  });

  /* DEFECT (G23, P11): the plan asks for "Tüm gönderimler" for owner and manager, leading to a send filter on the audit
     page. Neither the link nor the filter exists. Remove `.fails` once it is built. */
  it.fails("offers the owner the list of all sends", async () => {
    const box = await openBell("owner");
    expect(within(box).getByRole("link", { name: /Tüm gönderimler/ })).toBeTruthy();
  });
});
