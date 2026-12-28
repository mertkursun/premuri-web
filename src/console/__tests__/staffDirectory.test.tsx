import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { inMinutes, memberRow, minutesAgo } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click } = await import("./renderConsole");
const { clearFlash } = await import("../hooks/flash");
const { fetchStaff } = await import("../services/staff");

const invite = (id: string, email: string, minutes: number) => ({ id, org_id: "o1", email, role: "caregiver", expires_at: inMinutes(minutes), accepted_at: null, revoked_at: null });

beforeEach(() => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.rpcs.org_seat_usage = () => [{ seat_limit: 20, seats_used: 7 }];
  fake.state.rpcs.org_staff_directory = () => [
    { member_id: "m-burak", full_name: null, email: "burak@kurum.com.tr" },
    { member_id: "m-selin", full_name: "Selin Akın", email: "selin@kurum.com.tr" },
  ];
  fake.state.tables.org_members = [memberRow("selin", "caregiver"), memberRow("burak", "caregiver"), memberRow("eski", "caregiver", { status: "offboarded", offboarded_at: minutesAgo(100) })];
  fake.state.tables.org_visits = [{ id: "v1", org_id: "o1", caregiver_user_id: "u-eski", caregiver_name_snapshot: "Eski Çalışan", check_in_at: minutesAgo(5000), check_out_at: minutesAgo(4900), status: "completed" }];
  fake.state.tables.org_member_invites_public = [invite("i1", "ayse@kurum.com.tr", 4000), invite("i2", "gec@kurum.com.tr", -60)];
});
afterEach(() => {
  cleanup();
  clearFlash();
});

describe("staff directory", () => {
  it("shows names and addresses, the address alone without a name, and the visit name of former staff", async () => {
    await renderConsole("/console/staff", "manager");
    expect(await screen.findByRole("link", { name: "Selin Akın" })).toBeTruthy();
    expect(screen.getByText("selin@kurum.com.tr")).toBeTruthy();
    expect(screen.getByRole("link", { name: "burak@kurum.com.tr" })).toBeTruthy();
    expect(await screen.findByText("Bakıcı koltuğu 7 / 20")).toBeTruthy();
    click(/^Çıkmış/);
    expect(screen.getByRole("link", { name: "Eski Çalışan" })).toBeTruthy();
  });

  it("reads the next page after the last member id", async () => {
    const page = Array.from({ length: 500 }, (_, n) => ({ member_id: `x-${n}`, full_name: null, email: `x${n}@kurum.com.tr` }));
    fake.state.rpcs.org_staff_directory = (args) => (args.p_after_member_id === null ? page : [{ member_id: "m-selin", full_name: "Selin Akın", email: "selin@kurum.com.tr" }]);
    const result = await fetchStaff("o1", true);
    expect(fake.callsOf("org_staff_directory")).toEqual([{ p_org_id: "o1", p_after_member_id: null }, { p_org_id: "o1", p_after_member_id: "x-499" }]);
    expect(result.ok && result.data.find((m) => m.memberId === "m-selin")?.email).toBe("selin@kurum.com.tr");
  });

  it("is never asked for by a coordinator", async () => {
    await renderConsole("/console/schedule", "coordinator");
    await waitFor(() => expect(fake.state.reads).toContain("org_members"));
    expect(fake.callsOf("org_staff_directory")).toEqual([]);
  });

  it("gives a coordinator the names from the names-only list, and never an address", async () => {
    fake.state.rpcs.org_staff_names = () => [{ member_id: "m-burak", full_name: "Burak Tekin" }, { member_id: "m-selin", full_name: "Selin Akın", email: "sizmamali@kurum.com.tr" }];
    const result = await fetchStaff("o1", false);
    expect(fake.callsOf("org_staff_names")).toEqual([{ p_org_id: "o1", p_after_member_id: null }]);
    expect(fake.callsOf("org_staff_directory")).toEqual([]);
    expect(result.ok && result.data.filter((m) => m.status === "active").map((m) => m.name).sort()).toEqual(["Burak Tekin", "Selin Akın"]);
    expect(result.ok && result.data.every((m) => m.email === null)).toBe(true);
  });

  it("keeps the code for a coordinator while the server has no names-only list yet", async () => {
    const result = await fetchStaff("o1", false);
    expect(result.ok && result.data.find((m) => m.memberId === "m-selin")?.name).toBeNull();
  });

  it("keeps the list when the directory fails", async () => {
    delete fake.state.rpcs.org_staff_directory;
    await renderConsole("/console/staff");
    expect(await screen.findAllByRole("link", { name: /^Adı görünmeyen personel/ })).toHaveLength(2);
  });
});

describe("cancelling an invite", () => {
  const openDialog = async () => {
    await renderConsole("/console/staff", "manager");
    fireEvent.click(await screen.findByRole("button", { name: /^Bekleyen davet/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Daveti iptal et: ayse@kurum.com.tr" }));
    return within(screen.getByRole("dialog", { name: "Davet iptal edilsin mi?" }));
  };

  it("asks first, then cancels and refreshes the list", async () => {
    fake.state.rpcs.org_cancel_staff_invite = () => {
      fake.state.tables.org_member_invites_public = [];
      return null;
    };
    const dialog = await openDialog();
    expect(screen.queryByRole("button", { name: "Daveti iptal et: gec@kurum.com.tr" })).toBeNull();
    expect(fake.callsOf("org_cancel_staff_invite")).toEqual([]);
    fireEvent.click(dialog.getByRole("button", { name: "Daveti iptal et" }));
    expect(await screen.findByText("ayse@kurum.com.tr için davet iptal edildi.")).toBeTruthy();
    expect(fake.callsOf("org_cancel_staff_invite")).toEqual([{ p_invite_id: "i1" }]);
    await waitFor(() => expect(screen.queryByText("gec@kurum.com.tr")).toBeNull());
  });

  it("explains an invite that was used meanwhile and refreshes the list", async () => {
    fake.state.rpcs.org_cancel_staff_invite = () => {
      fake.state.tables.org_member_invites_public = [];
      throw new DbError("ORG_INVITE_NOT_PENDING");
    };
    const dialog = await openDialog();
    fireEvent.click(dialog.getByRole("button", { name: "Daveti iptal et" }));
    expect(await dialog.findByText(/Bu davet artık beklemede değil/)).toBeTruthy();
    expect(dialog.queryByRole("button", { name: "Daveti iptal et" })).toBeNull();
    await waitFor(() => expect(screen.queryByText("gec@kurum.com.tr")).toBeNull());
    expect(screen.queryByText(/için davet iptal edildi/)).toBeNull();
  });
});

describe("offboarding", () => {
  const openDialog = async () => {
    await renderConsole("/console/staff/m-selin");
    fireEvent.click(await screen.findByRole("button", { name: "İşten çıkar" }));
    await screen.findByText(/hasta grubundan çıkarılacak/);
  };
  it("counts the open invites of the same address", async () => {
    fake.state.tables.org_member_invites_public = [invite("i3", "selin@kurum.com.tr", 900), invite("i1", "ayse@kurum.com.tr", 900)];
    await openDialog();
    expect(await screen.findByText("1 bekleyen davet iptal edilecek.")).toBeTruthy();
  });
  it("says nothing about invites when the address is unknown", async () => {
    fake.state.rpcs.org_staff_directory = () => [];
    await openDialog();
    expect(screen.queryByText(/bekleyen davet iptal edilecek/)).toBeNull();
  });
});
