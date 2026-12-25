import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { consentRow, inMinutes, linkRow, memberRow, minutesAgo, patientRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click, type } = await import("./renderConsole");
const { clearFlash } = await import("../hooks/flash");
const { assignableRoles, canOffboard, parseEmailList, seatLevel } = await import("../lib/staffModel");

beforeEach(() => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.tables.org_members = [memberRow("selin", "caregiver"), memberRow("burak", "caregiver"), memberRow("deniz", "owner"), memberRow("eski", "caregiver", { status: "offboarded", offboarded_at: minutesAgo(100) })];
  fake.state.tables.org_visits = [{ id: "v1", org_id: "o1", caregiver_user_id: "u-selin", caregiver_name_snapshot: "Selin Akın", check_in_at: minutesAgo(50), check_out_at: null, status: "open", org_patients: { display_name: "Hatice Yıldırım" } }];
  fake.state.rpcs.org_seat_usage = () => [{ seat_limit: 20, seats_used: 2 }];
  fake.state.rpcs.org_staff_directory = () => [];
  fake.state.tables.care_group_members = [linkRow("1", "selin")];
  fake.state.tables.org_patients = [patientRow("1", "Hatice Yıldırım"), patientRow("2", "Mehmet Aksoy"), patientRow("3", "İsmail Doğan", { status: "pending_consent" })];
  fake.state.tables.org_group_consents = [consentRow("1"), consentRow("2")];
  fake.state.tables.org_member_invites_public = [{ id: "i1", org_id: "o1", email: "ayse@kurum.com.tr", role: "caregiver", expires_at: inMinutes(60 * 24 * 3 - 5), accepted_at: null, revoked_at: null }];
});
afterEach(() => {
  cleanup();
  clearFlash();
});

describe("staff rules", () => {
  it("parses a pasted list with line numbers", () => {
    expect(parseEmailList("Ayse@Kurum.com\n\nAli Kaya <ali@kurum.com>; bozuk@\nayse@kurum.com, a..b@kurum.com")).toEqual({
      valid: ["ayse@kurum.com", "ali@kurum.com"],
      invalid: [{ line: 3, text: "bozuk@" }, { line: 4, text: "a..b@kurum.com" }],
      duplicates: 1,
    });
  });
  it("keeps owners out of a manager's reach", () => {
    expect(assignableRoles("manager", "caregiver")).toEqual(["manager", "coordinator", "caregiver"]);
    expect(assignableRoles("manager", "owner")).toEqual([]);
    expect(assignableRoles("coordinator", "caregiver")).toEqual([]);
    const target = { role: "owner", status: "active", userId: "u1" } as const;
    expect([canOffboard("manager", target, "me"), canOffboard("owner", target, "me"), canOffboard("owner", target, "u1")]).toEqual([false, true, false]);
    expect([seatLevel(17, 20), seatLevel(18, 20), seatLevel(20, 20)]).toEqual(["normal", "low", "full"]);
  });
});

describe("staff list", () => {
  it("is closed to coordinators", async () => {
    await renderConsole("/console/staff", "coordinator");
    expect(await screen.findByText("Bu sayfaya erişiminiz yok")).toBeTruthy();
    expect(fake.state.reads).not.toContain("org_member_invites_public");
  });

  it("counts caregiver seats, separates people who left and never hides a missing name", async () => {
    await renderConsole("/console/staff");
    expect(await screen.findByRole("link", { name: "Selin Akın" })).toBeTruthy();
    expect(await screen.findByText("Bakıcı koltuğu 2 / 20")).toBeTruthy();
    expect(screen.getAllByRole("rowheader")).toHaveLength(3);
    expect(screen.getAllByText(/^Adı görünmeyen personel/)).toHaveLength(2);
    click(/^Çıkmış/);
    expect(screen.getAllByRole("rowheader")).toHaveLength(1);
  });

  it("falls back to the used seats when the seat answer fails", async () => {
    delete fake.state.rpcs.org_seat_usage;
    await renderConsole("/console/staff", "manager");
    expect(await screen.findByText("Kullanılan bakıcı koltuğu: 2")).toBeTruthy();
  });

  it("lists pending invites with the time left", async () => {
    await renderConsole("/console/staff");
    fireEvent.click(await screen.findByRole("button", { name: /^Bekleyen davet/ }));
    expect(await screen.findByText("ayse@kurum.com.tr")).toBeTruthy();
    expect(screen.getByText("3 gün kaldı")).toBeTruthy();
  });
});

describe("bulk invite", () => {
  const openDialog = async (text: string) => {
    await renderConsole("/console/staff");
    await screen.findByRole("link", { name: "Selin Akın" });
    click("Personel davet et");
    type("E-postalar (satır başına bir)", text);
    click("Listeyi kontrol et");
  };

  it("sends only valid addresses in the function's own shape and sums up the answer", async () => {
    fake.state.invoke = async () => ({ data: { created: 1, skipped_existing: 1, skipped_invalid: 0 }, error: null });
    await openDialog("yeni@kurum.com.tr\nayse@kurum.com.tr\nuc@kurum.com.tr\nbozuk");
    expect(screen.getByText("3 geçerli · 1 geçersiz")).toBeTruthy();
    expect(screen.getByText("Satır 4:")).toBeTruthy();
    await waitFor(() => expect(screen.getByText("1 adresin bekleyen daveti var, atlanacak.")).toBeTruthy());
    click("3 davet gönder");
    expect(await screen.findByText("1 davet gönderildi.")).toBeTruthy();
    expect(screen.getByText(/1 adrese e-posta gönderilemedi/)).toBeTruthy();
    expect(fake.callsOf("org-invite-staff")).toEqual([{ orgId: "o1", role: "caregiver", emails: ["yeni@kurum.com.tr", "ayse@kurum.com.tr", "uc@kurum.com.tr"] }]);
  });

  it("stops above 100 addresses and explains a refused call", async () => {
    await openDialog(Array.from({ length: 101 }, (_, i) => `a${i}@kurum.com.tr`).join("\n"));
    expect(screen.getByText(/en çok 100 davet/)).toBeTruthy();
    fake.state.invoke = async () => ({ data: null, error: { context: new Response(JSON.stringify({ error: "ORG_INVITE_DAILY_LIMIT" }), { status: 429 }) } });
    type("E-postalar (satır başına bir)", "a@kurum.com.tr");
    click("Listeyi kontrol et");
    click("1 davet gönder");
    expect(await screen.findByText(/Günlük davet sınırına ulaştınız/)).toBeTruthy();
  });

  it("returns the focus to its button", async () => {
    await renderConsole("/console/staff");
    await screen.findByRole("link", { name: "Selin Akın" });
    const trigger = screen.getByRole("button", { name: "Personel davet et" });
    trigger.focus();
    fireEvent.click(trigger);
    click("Vazgeç");
    expect(document.activeElement).toBe(trigger);
  });
});

describe("staff member page", () => {
  const PAGE = "/console/staff/m-selin";
  const open = async (path = PAGE, role: "owner" | "manager" = "owner") => {
    await renderConsole(path, role);
    await screen.findByText("Kurumdaki rolü");
  };

  it("changes the role only after saving and explains a full contract", async () => {
    fake.state.rpcs.org_set_member_role = () => {
      throw new DbError("ORG_SEAT_LIMIT");
    };
    await open();
    type("Rol", "coordinator");
    expect(fake.callsOf("org_set_member_role")).toEqual([]);
    click("Rolü kaydet");
    expect(await screen.findByText(/bakıcı koltukları doldu/)).toBeTruthy();
    expect(fake.callsOf("org_set_member_role")).toEqual([{ p_member_id: "m-selin", p_role: "coordinator" }]);
  });

  it("does not let a manager touch an owner", async () => {
    await open("/console/staff/m-deniz", "manager");
    expect(screen.queryByLabelText("Rol")).toBeNull();
    expect(screen.queryByRole("button", { name: "İşten çıkar" })).toBeNull();
    expect(screen.getByText("Kurum sahibini yalnız başka bir kurum sahibi çıkarabilir.")).toBeTruthy();
  });

  it("assigns to a group with consent; groups without consent are closed with the reason", async () => {
    fake.state.rpcs.org_assign_staff = () => null;
    await open();
    click("Gruba ata");
    const dialog = await screen.findByRole("dialog", { name: /hasta grubuna atansın mı/ });
    const closed = await within(dialog).findByRole<HTMLInputElement>("radio", { name: /İsmail Doğan/ });
    expect(closed.disabled).toBe(true);
    expect(within(dialog).queryByRole("radio", { name: /Hatice Yıldırım/ })).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "Gruba ata" }));
    expect(within(dialog).getByText("Bir hasta grubu seçin.")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("radio", { name: /Mehmet Aksoy/ }));
    fireEvent.change(within(dialog).getByLabelText("Gruptaki rolü"), { target: { value: "admin" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Gruba ata" }));
    await waitFor(() => expect(fake.callsOf("org_assign_staff")).toEqual([{ p_group_id: "g-2", p_member_id: "m-selin", p_group_role: "admin" }]));
  });

  it("removes from a group after a confirmation", async () => {
    fake.state.rpcs.org_unassign_staff = () => null;
    await open();
    fireEvent.click(await screen.findByRole("button", { name: "Hatice Yıldırım grubundan çıkar" }));
    expect(fake.callsOf("org_unassign_staff")).toEqual([]);
    click("Gruptan çıkar");
    await waitFor(() => expect(fake.callsOf("org_unassign_staff")).toEqual([{ p_group_id: "g-1", p_member_id: "m-selin" }]));
  });

  it("names the patient of a shift whose group has left the organization", async () => {
    fake.state.tables.org_patients = [patientRow("7", "Kemal Aydın", { group_id: null, status: "detached" }), patientRow("8", "Pakize Er", { group_id: null, status: "detached" })];
    fake.state.tables.org_shifts = [{ id: "s1", org_id: "o1", group_id: null, org_patient_id: "p-8", caregiver_user_id: "u-selin", status: "scheduled", starts_at: inMinutes(1), ends_at: inMinutes(61) }];
    await open();
    expect(await screen.findByText("Pakize Er")).toBeTruthy();
    expect(screen.queryByText("Kemal Aydın")).toBeNull();
  });

  it("lists the counted effects, wants the name, then returns to the list with a message", async () => {
    fake.state.tables.org_shifts = [1, 2].map((n) => ({ id: `s${n}`, org_id: "o1", group_id: "g-1", caregiver_user_id: "u-selin", status: "scheduled", starts_at: inMinutes(n * 100), ends_at: inMinutes(n * 100 + 60) }));
    fake.state.rpcs.org_offboard_member = () => ({ status: "offboarded", groups: 1, shifts_cancelled: 2, visits_closed: 1 });
    await open();
    click("İşten çıkar");
    expect(await screen.findByText("1 hasta grubundan çıkarılacak.")).toBeTruthy();
    expect(screen.getByText("2 gelecek vardiya iptal edilecek.")).toBeTruthy();
    expect(screen.getByText("Süren 1 ziyaret otomatik kapatılacak.")).toBeTruthy();
    const dialog = within(screen.getByRole("dialog", { name: /işten çıkarılsın mı/ }));
    fireEvent.click(dialog.getByRole("button", { name: "İşten çıkar" }));
    expect(fake.callsOf("org_offboard_member")).toEqual([]);
    type(/yazın$/, "Selin Akın");
    fireEvent.click(dialog.getByRole("button", { name: "İşten çıkar" }));
    await waitFor(() => expect(window.location.pathname).toBe("/console/staff"));
    expect(fake.callsOf("org_offboard_member")).toEqual([{ p_member_id: "m-selin" }]);
    expect(screen.getByText("Selin Akın için kurum erişimi kapatıldı.")).toBeTruthy();
  });

  it("does not offer the confirmation while the effects are unknown", async () => {
    await open();
    fake.state.failing.add("org_shifts");
    click("İşten çıkar");
    const dialog = within(await screen.findByRole("dialog", { name: /işten çıkarılsın mı/ }));
    expect(await dialog.findByRole("button", { name: "Yeniden dene" })).toBeTruthy();
    expect(dialog.queryByLabelText(/yazın$/)).toBeNull();
  });
});

/* 20270110000019: org_family_seats, org_remove_family_seat; owner and manager only. */
describe("family access of staff", () => {
  const seat = (over: Record<string, unknown> = {}) => ({ seat_id: "seat-1", member_id: "m-selin", member_name: "Selin Akın", member_status: "active", group_id: "g-1", patient_name: "Hatice Yıldırım", role: "viewer", joined_at: "2026-03-05T09:00:00Z", is_consent_subject: false, ...over });
  const seats = (...rows: Record<string, unknown>[]) => {
    fake.state.rpcs.org_family_seats = () => rows;
  };
  const section = async () => within(await screen.findByRole("region", { name: "Aile erişimi" }));

  it("is a calm notice above the list, with the patients in the person's row, for the people of the open tab", async () => {
    seats(seat(), seat({ seat_id: "seat-2", group_id: "g-2", patient_name: "Mehmet Aksoy" }), seat({ seat_id: "seat-3", member_id: "m-eski", member_status: "offboarded" }));
    await renderConsole("/console/staff", "manager");
    const notice = (await screen.findByText(/^1 kişinin bazı hastalara aile erişimi de var.*gerçekten bir yakın olabilir/)).closest("[role]");
    expect(notice?.getAttribute("role")).toBe("status");
    expect(within(screen.getByRole("rowheader", { name: /Selin Akın/ })).getByText("Aile erişimi: Hatice Yıldırım, Mehmet Aksoy")).toBeTruthy();
    expect(screen.getAllByText(/^Aile erişimi: /)).toHaveLength(1);
    click(/^Çıkmış/);
    expect(screen.getByText("Aile erişimi: Hatice Yıldırım")).toBeTruthy();
    expect(fake.callsOf("org_family_seats")).toEqual([{ p_org_id: "o1" }]);
  });

  it("says nothing without such seats and says so when they cannot be read", async () => {
    seats();
    await renderConsole("/console/staff");
    await screen.findByRole("link", { name: "Selin Akın" });
    await waitFor(() => expect(fake.callsOf("org_family_seats")).toHaveLength(1));
    expect(screen.queryByText(/aile erişim/i)).toBeNull();
    cleanup();
    delete fake.state.rpcs.org_family_seats;
    await renderConsole("/console/staff");
    expect(await screen.findByText(/aile erişimleri okunamadı/)).toBeTruthy();
  });

  it("is neither read nor shown for a coordinator", async () => {
    seats(seat());
    await renderConsole("/console/staff/m-selin", "coordinator");
    expect(await screen.findByText("Bu sayfaya erişiminiz yok")).toBeTruthy();
    expect(fake.callsOf("org_family_seats")).toEqual([]);
  });

  it("is removed only after a confirmation that names the person, the patient and the consequence", async () => {
    let rows = [seat()];
    fake.state.rpcs.org_family_seats = () => rows;
    fake.state.rpcs.org_remove_family_seat = () => {
      rows = [];
      return null;
    };
    await renderConsole("/console/staff/m-selin", "manager");
    const own = await section();
    expect(own.getByText(/vardiya ve rıza kurallarının dışındadır/)).toBeTruthy();
    fireEvent.click(own.getByRole("button", { name: "Kaldır: Hatice Yıldırım için aile erişimi" }));
    const dialog = within(screen.getByRole("dialog", { name: "Selin Akın, Hatice Yıldırım için aile erişiminden çıkarılsın mı?" }));
    expect(dialog.getByText(/bakım bilgilerini aile üyesi olarak artık göremez/)).toBeTruthy();
    expect(fake.callsOf("org_remove_family_seat")).toEqual([]);
    fireEvent.click(dialog.getByRole("button", { name: "Aile erişimini kaldır" }));
    expect(await screen.findByText("Selin Akın, Hatice Yıldırım için aile erişiminden çıkarıldı.")).toBeTruthy();
    expect(fake.callsOf("org_remove_family_seat")).toEqual([{ p_seat_id: "seat-1" }]);
    await waitFor(() => expect(screen.queryByRole("region", { name: "Aile erişimi" })).toBeNull());
  });

  it("wants the consent withdrawn first, also when the server finds out later", async () => {
    let isSubject = true;
    fake.state.rpcs.org_family_seats = () => [seat({ is_consent_subject: isSubject })];
    fake.state.rpcs.org_remove_family_seat = () => {
      isSubject = true;
      throw new DbError("ORG_SEAT_CONSENT_SUBJECT");
    };
    await renderConsole("/console/staff/m-selin");
    const own = await section();
    expect(own.getByText(/Önce hasta grubu sayfasından rızayı geri alın/)).toBeTruthy();
    expect(own.queryByRole("button")).toBeNull();
    expect(own.getByRole("link", { name: "Hatice Yıldırım" }).getAttribute("href")).toBe("/console/patients/g-1");
    cleanup();
    isSubject = false;
    await renderConsole("/console/staff/m-selin");
    fireEvent.click((await section()).getByRole("button", { name: /^Kaldır/ }));
    click("Aile erişimini kaldır");
    expect(await within(screen.getByRole("dialog")).findByText(/hastanın rızasını veren kişi/)).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("button", { name: /^Kaldır/ })).toBeNull());
  });

  it("keeps the message when a colleague was faster and the seat is gone", async () => {
    let rows = [seat()];
    fake.state.rpcs.org_family_seats = () => rows;
    fake.state.rpcs.org_remove_family_seat = () => {
      rows = [];
      throw new DbError("NOT_FOUND");
    };
    await renderConsole("/console/staff/m-selin");
    fireEvent.click((await section()).getByRole("button", { name: /^Kaldır/ }));
    click("Aile erişimini kaldır");
    await waitFor(() => expect(screen.queryByRole("link", { name: "Hatice Yıldırım", hidden: true })?.closest("[aria-labelledby=family-seats-title]") ?? null).toBeNull());
    expect(within(screen.getByRole("dialog")).getByRole("alert")).toBeTruthy();
  });

  it("does not let a manager remove an owner's", async () => {
    seats(seat({ member_id: "m-deniz" }));
    await renderConsole("/console/staff/m-deniz", "manager");
    const own = await section();
    expect(own.getByText("Kurum sahibinin aile erişimini yalnız kurum sahibi kaldırabilir.")).toBeTruthy();
    expect(own.queryByRole("button")).toBeNull();
    cleanup();
    await renderConsole("/console/staff/m-deniz", "owner");
    expect((await section()).getByRole("button", { name: /^Kaldır/ })).toBeTruthy();
  });

  const kept = (...ids: string[]) => ids.map((id) => ({ seat_id: `seat-${id}`, group_id: `g-${id}`, role: "viewer", patient_name: id === "1" ? "Hatice Yıldırım" : "Mehmet Aksoy" }));
  const offboarding = async (...ids: string[]) => {
    fake.state.rpcs.org_offboard_member = () => {
      fake.state.tables.org_members = [memberRow("selin", "caregiver", { status: "offboarded", offboarded_at: minutesAgo(0) })];
      return { status: "offboarded", groups: 1, shifts_cancelled: 0, visits_closed: 0, family_seats: kept(...ids) };
    };
    await renderConsole("/console/staff/m-selin");
    await section();
    click("İşten çıkar");
    /* The effects are counted first; the confirmation is a second dialog. */
    await screen.findByLabelText(/yazın$/);
    return within(screen.getByRole("dialog"));
  };
  const confirmOffboard = () => {
    type(/yazın$/, "Selin Akın");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "İşten çıkar" }));
  };

  it("removes the listed family access with the offboarding: the box is ticked from the start", async () => {
    seats(seat(), seat({ seat_id: "seat-2", group_id: "g-2", patient_name: "Mehmet Aksoy" }));
    fake.state.rpcs.org_remove_family_seat = () => null;
    const dialog = await offboarding("1", "2");
    const box = (await dialog.findByLabelText("Aile olarak katıldığı 2 gruptaki erişimini de kaldır")) as HTMLInputElement;
    expect(box.checked).toBe(true);
    expect(dialog.getByText("Hatice Yıldırım · İzleyici")).toBeTruthy();
    expect(dialog.getByText("Mehmet Aksoy · İzleyici")).toBeTruthy();
    expect(fake.callsOf("org_remove_family_seat")).toEqual([]);
    confirmOffboard();
    expect(await screen.findByText(/2 hasta grubundaki aile erişimi de kaldırıldı/)).toBeTruthy();
    expect(fake.callsOf("org_remove_family_seat")).toEqual([{ p_seat_id: "seat-1" }, { p_seat_id: "seat-2" }]);
    expect(window.location.pathname).toBe("/console/staff");
  });

  it("names the group whose family access could not be removed and stays on the page", async () => {
    seats(seat(), seat({ seat_id: "seat-2", group_id: "g-2", patient_name: "Mehmet Aksoy" }));
    fake.state.rpcs.org_remove_family_seat = (args) => {
      if (args.p_seat_id === "seat-2") throw new DbError("ORG_SEAT_CONSENT_SUBJECT");
      return null;
    };
    await offboarding("1", "2");
    confirmOffboard();
    expect(await screen.findByText(/şu gruplardaki aile erişimi kaldırılamadı: Mehmet Aksoy\./)).toBeTruthy();
    expect(window.location.pathname).toBe("/console/staff/m-selin");
  });

  it("never offers the seat of the person who gave the consent, and removes only what it listed", async () => {
    seats(seat({ is_consent_subject: true }));
    const dialog = await offboarding("1");
    expect(await dialog.findByText(/1 hasta grubundaki aile erişimi kapanmaz/)).toBeTruthy();
    expect(dialog.queryByRole("checkbox")).toBeNull();
    confirmOffboard();
    expect(await screen.findByText(/1 hasta grubunda aile erişimi sürüyor/)).toBeTruthy();
    expect(fake.callsOf("org_remove_family_seat")).toEqual([]);
  });

  it("stays on the page after offboarding and lists what is left when the box is cleared", async () => {
    seats(seat());
    const dialog = await offboarding("1");
    fireEvent.click(await dialog.findByLabelText("Aile olarak katıldığı 1 gruptaki erişimini de kaldır"));
    expect(dialog.getByText(/aile üyesi olarak görmeye devam eder/)).toBeTruthy();
    confirmOffboard();
    expect(await screen.findByText(/1 hasta grubunda aile erişimi sürüyor/)).toBeTruthy();
    expect(window.location.pathname).toBe("/console/staff/m-selin");
    const own = await section();
    expect(await own.findByText(/kurumdan ayrıldı ama bu hastalara/)).toBeTruthy();
    expect(own.getByRole("button", { name: /^Kaldır/ })).toBeTruthy();
    await waitFor(() => expect(document.activeElement?.id).toBe("family-seats-title"));
    expect(fake.callsOf("org_remove_family_seat")).toEqual([]);
  });
});

describe("two-step verification of a manager or coordinator, reset by the owner", () => {
  const OPEN = "İki adımlı doğrulamayı sıfırla";
  const withManager = () => {
    fake.state.tables.org_members = [...(fake.state.tables.org_members ?? []), memberRow("mert", "manager")];
  };
  const refusal = (code: string, status: number) => async () => ({ data: null, error: { context: new Response(JSON.stringify({ error: code }), { status }) } });

  it("is drawn only for an owner looking at an active manager or coordinator", async () => {
    const { canResetConsoleStep } = await import("../lib/staffModel");
    const target = (role: "owner" | "manager" | "coordinator" | "caregiver", status: "active" | "offboarded" = "active") => ({ role, status, userId: "u-x" });
    expect([canResetConsoleStep("owner", target("manager"), "me"), canResetConsoleStep("owner", target("coordinator"), "me")]).toEqual([true, true]);
    expect([canResetConsoleStep("owner", target("owner"), "me"), canResetConsoleStep("owner", target("caregiver"), "me"), canResetConsoleStep("owner", target("manager", "offboarded"), "me"), canResetConsoleStep("owner", target("manager"), "u-x")]).toEqual([false, false, false, false]);
    expect([canResetConsoleStep("manager", target("coordinator"), "me"), canResetConsoleStep("coordinator", target("manager"), "me")]).toEqual([false, false]);
    withManager();
    await renderConsole("/console/staff/m-mert", "manager");
    await screen.findByRole("heading", { name: "Kurumdaki rolü" });
    expect(screen.queryByRole("button", { name: OPEN })).toBeNull();
    cleanup();
    await renderConsole("/console/staff/m-selin", "owner");
    await screen.findByRole("heading", { name: "Kurumdaki rolü" });
    expect(screen.queryByRole("button", { name: OPEN })).toBeNull();
  });

  it("asks the owner to check the person first, then calls the function with the member only", async () => {
    withManager();
    fake.state.invoke = async () => ({ data: { status: "reset" }, error: null });
    await renderConsole("/console/staff/m-mert", "owner");
    click(await screen.findByRole("button", { name: OPEN }).then(() => OPEN));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText("Kişinin açık olan bütün oturumları kapanır.")).toBeTruthy();
    expect(dialog.getByText(/yeniden kurar/)).toBeTruthy();
    fireEvent.click(dialog.getByRole("button", { name: "Sıfırla" }));
    expect(dialog.getByText(/önce kişiyle konuşun/)).toBeTruthy();
    expect(fake.callsOf("org-console-step-reset")).toEqual([]);
    fireEvent.click(dialog.getByRole("checkbox"));
    fireEvent.click(dialog.getByRole("button", { name: "Sıfırla" }));
    expect(await screen.findByText(/iki adımlı doğrulama sıfırlandı/)).toBeTruthy();
    expect(fake.callsOf("org-console-step-reset")).toEqual([{ memberId: "m-mert" }]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("says why the server refused and keeps the dialog", async () => {
    withManager();
    fake.state.invoke = refusal("ORG_STEP_RESET_LIMIT", 429);
    await renderConsole("/console/staff/m-mert", "owner");
    click(await screen.findByRole("button", { name: OPEN }).then(() => OPEN));
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.click(dialog.getByRole("checkbox"));
    fireEvent.click(dialog.getByRole("button", { name: "Sıfırla" }));
    expect(await dialog.findByText(/bugün 3 kez sıfırlandı/)).toBeTruthy();
    expect(screen.queryByText(/iki adımlı doğrulama sıfırlandı\./)).toBeNull();
  });
});
