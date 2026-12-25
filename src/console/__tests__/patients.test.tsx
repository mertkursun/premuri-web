import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { consentRow, detailJson, inMinutes, linkRow, minutesAgo, patientRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click, type } = await import("./renderConsole");
const { clearFlash } = await import("../hooks/flash");
const { currentConsent, parseConsent } = await import("../services/patients");
const { parseGroupDetail } = await import("../services/groupDetail");
const { validateAttestation, validatePatient, EMPTY_PATIENT, splitCode } = await import("../lib/patientForm");

const PAGE = "/console/patients/g-1";

beforeEach(() => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.rpcs.console_group_detail = ({ p_group_id }) => detailJson(String(p_group_id));
  fake.state.tables.org_patients = [patientRow("1", "Hatice Yıldırım")];
  fake.state.tables.org_group_consents = [consentRow("1")];
});
afterEach(() => {
  cleanup();
  clearFlash();
});

describe("patient rules", () => {
  it("validates the register entry at its limits", () => {
    expect(validatePatient(EMPTY_PATIENT).errors).toEqual({ displayName: "nameRequired" });
    expect(validatePatient({ ...EMPTY_PATIENT, displayName: "a".repeat(80), externalRef: "b".repeat(40), addressLine: "c".repeat(200) }).value).not.toBeNull();
    expect(validatePatient({ ...EMPTY_PATIENT, displayName: "a".repeat(81), externalRef: "b".repeat(41), addressLine: "c".repeat(201) }).errors).toEqual({ displayName: "nameLong", externalRef: "refLong", addressLine: "addressLong" });
    expect(validatePatient({ ...EMPTY_PATIENT, displayName: "Ali", lat: "40,99" }).errors).toEqual({ lng: "lng" });
    expect(validatePatient({ ...EMPTY_PATIENT, displayName: " Ali  Kaya ", lat: "40,99", lng: "29.02" }).value).toEqual({ displayName: "Ali Kaya", externalRef: null, addressLine: null, geo: { lat: 40.99, lng: 29.02 } });
    expect(validatePatient({ ...EMPTY_PATIENT, displayName: "Ali", lat: "91", lng: "29" }).errors).toEqual({ lat: "lat" });
  });
  it("refuses a future signature date", () => {
    expect(validateAttestation({ documentRef: "", signedOn: "" }, "2026-12-23")).toEqual({ documentRef: "documentRequired", signedOn: "dateRequired" });
    expect(validateAttestation({ documentRef: "RB-1", signedOn: "2026-12-24" }, "2026-12-23")).toEqual({ signedOn: "dateFuture" });
    expect(validateAttestation({ documentRef: "RB-1", signedOn: "2026-12-23" }, "2026-12-23")).toEqual({});
    expect(splitCode("K7Q4MZ")).toBe("K7Q 4MZ");
  });
  it("prefers the live consent over a newer closed one", () => {
    const rows = [consentRow("1", { id: "old", requested_at: "2026-01-01T00:00:00Z" }), consentRow("1", { id: "new", status: "declined", requested_at: "2026-02-01T00:00:00Z" })];
    expect(currentConsent(rows.flatMap((row) => parseConsent(row) ?? []))?.id).toBe("old");
    expect(parseGroupDetail({ doses_today: [] })).toBeNull();
  });
});

describe("patient page with consent", () => {
  it("shows doses, check-ins, visits, shifts and the split team, and says that the visit is audited", async () => {
    await renderConsole(PAGE, "coordinator");
    expect(await screen.findByText("Levotiroksin")).toBeTruthy();
    for (const text of ["Verildi", "Almadı", "Gecikti", "Bekliyor", "1 / 4", "Kurum personeli · 1", "Aile · 1 (koltuk saymaz)", "Adrese 40 m", "Düzeltildi"]) expect(screen.getByText(text)).toBeTruthy();
    expect(screen.getByRole("note").textContent).toContain("denetim kaydına yazıldı");
    expect(fake.callsOf("console_group_detail")).toEqual([{ p_group_id: "g-1" }]);
  });

  it("leads to this patient's status report and shift form", async () => {
    await renderConsole(PAGE, "coordinator");
    expect((await screen.findByRole("link", { name: "Durum raporu" })).getAttribute("href")).toBe("/console/reports?patient=g-1");
    expect(screen.getByRole("link", { name: "Vardiya ekle" }).getAttribute("href")).toBe("/console/schedule?new=g-1");
  });

  it("lets an owner or manager withdraw the consent after typing the name", async () => {
    fake.state.tables.care_group_members = [linkRow("1", "selin"), linkRow("2", "selin")];
    fake.state.tables.org_shifts = [{ id: "s1", group_id: "g-1", status: "scheduled", starts_at: inMinutes(100) }, { id: "s0", group_id: "g-1", status: "scheduled", starts_at: minutesAgo(100) }];
    fake.state.rpcs.revoke_org_consent = () => ({ status: "detached", has_new_owner: true, staff_removed: 1 });
    await renderConsole(PAGE, "manager");
    fireEvent.click(await screen.findByRole("button", { name: "Rızayı geri al" }));
    expect(await screen.findByText("1 personel gruptan çıkarılır.")).toBeTruthy();
    expect(await screen.findByText("1 gelecek vardiya iptal edilir.")).toBeTruthy();
    type(/yazın$/, "Hatice");
    click("Erişimi kaldır");
    expect(fake.callsOf("revoke_org_consent")).toEqual([]);
    type(/yazın$/, "hatice yıldırım");
    click("Erişimi kaldır");
    await waitFor(() => expect(window.location.pathname).toBe("/console"));
    expect(fake.callsOf("revoke_org_consent")).toEqual([{ p_group_id: "g-1" }]);
  });

  it("does not offer that to a coordinator", async () => {
    await renderConsole(PAGE, "coordinator");
    await screen.findByText("Levotiroksin");
    expect(screen.queryByRole("button", { name: "Rızayı geri al" })).toBeNull();
    expect(screen.getByText("Rızayı kurum sahibi ya da yönetici geri alabilir.")).toBeTruthy();
  });

  it("falls back to the closed view when the server reports a missing consent", async () => {
    fake.state.rpcs.console_group_detail = () => {
      throw new DbError("ORG_CONSENT_REQUIRED");
    };
    await renderConsole(PAGE);
    expect(await screen.findByText(/Bu grubun rızası yok/)).toBeTruthy();
  });
});

describe("patient page without consent", () => {
  beforeEach(() => {
    fake.state.tables.org_patients = [patientRow("1", "Hatice Yıldırım", { status: "pending_consent" })];
    fake.state.tables.org_group_consents = [];
  });

  it("never asks for clinical data", async () => {
    await renderConsole(PAGE);
    expect(await screen.findByText(/Bu grubun rızası yok/)).toBeTruthy();
    expect(screen.queryByText("Bugünkü dozlar")).toBeNull();
    expect(screen.queryByRole("link", { name: "Durum raporu" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Vardiya ekle" })).toBeNull();
    expect(fake.callsOf("console_group_detail")).toEqual([]);
  });

  it("records a written statement with the RPC's parameters", async () => {
    fake.state.rpcs.org_attest_consent = () => "c-new";
    await renderConsole(PAGE, "coordinator");
    fireEvent.click(await screen.findByRole("button", { name: "Yazılı rıza beyanı gir" }));
    click("Beyanı kaydet");
    expect(screen.getByText("Belge numarasını girin.")).toBeTruthy();
    await waitFor(() => expect(document.activeElement?.id).toBe("attest-ref"));
    type("Belge no", "RB-7");
    type("İmza tarihi", "2026-01-05");
    click("Beyanı kaydet");
    await waitFor(() => expect(fake.callsOf("org_attest_consent")).toEqual([{ p_group_id: "g-1", p_document_ref: "RB-7", p_signed_on: "2026-01-05", p_subject: "patient" }]));
  });

  it("asks the same person again after a refusal, and not while a request is pending", async () => {
    fake.state.rpcs.request_org_consent = () => "c-new";
    fake.state.tables.org_group_consents = [consentRow("1", { status: "declined", granted_at: null })];
    await renderConsole(PAGE);
    fireEvent.click(await screen.findByRole("button", { name: "Rızayı yeniden iste" }));
    await waitFor(() => expect(fake.callsOf("request_org_consent")).toEqual([{ p_group_id: "g-1", p_subject_user_id: "u-pat" }]));
    cleanup();
    fake.state.tables.org_group_consents = [consentRow("1", { status: "pending", granted_at: null })];
    await renderConsole(PAGE);
    expect(await screen.findByText(/yanıt bekleniyor/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Rızayı yeniden iste" })).toBeNull();
  });

  it("tells a missing group from a failed read", async () => {
    fake.state.tables.org_patients = [];
    await renderConsole(PAGE);
    expect(await screen.findByText("Hasta grubu bulunamadı")).toBeTruthy();
    cleanup();
    fake.state.failing.add("org_patients");
    await renderConsole(PAGE);
    expect(await screen.findByRole("button", { name: "Yeniden dene" })).toBeTruthy();
  });
});

describe("new patient wizard", () => {
  const start = async () => {
    await renderConsole("/console/patients/new", "coordinator");
    await screen.findByLabelText("Ad soyad");
  };

  it("focuses the first invalid field and sends nothing", async () => {
    await start();
    click("Hasta grubunu aç");
    expect(screen.getByText("Hastanın adını ve soyadını girin.")).toBeTruthy();
    await waitFor(() => expect(document.activeElement?.id).toBe("patient-displayName"));
    expect(fake.callsOf("org_create_patient_group")).toEqual([]);
  });

  it("goes record → consent → family code", async () => {
    fake.state.rpcs.org_create_patient_group = () => ({ group_id: "g-9", org_patient_id: "p-9" });
    fake.state.rpcs.org_create_family_invite = () => "K7Q4MZ";
    fake.state.rpcs.org_consent_candidates = () => [];
    await start();
    type("Ad soyad", "Ali Kaya");
    click("Hasta grubunu aç");
    expect(await screen.findByText("Rıza nasıl alınacak?")).toBeTruthy();
    expect(fake.callsOf("org_create_patient_group")).toEqual([{ p_org_id: "o1", p_display_name: "Ali Kaya", p_external_ref: null, p_address_line: null, p_geo_lat: null, p_geo_lng: null }]);
    expect(document.querySelector('[aria-current="step"]')?.textContent).toContain("Rıza");
    /* In-app consent: the code is handed out here, the request waits for somebody to join. */
    expect(await screen.findByText(/Önce aile davet kodunu verin/)).toBeTruthy();
    expect(fake.callsOf("org_consent_candidates")).toEqual([]);
    fireEvent.change(screen.getByLabelText("Katılacak kişinin rolü"), { target: { value: "caregiver" } });
    click("Kod oluştur");
    expect(await screen.findByText("K7Q 4MZ")).toBeTruthy();
    click("Devam et");
    expect(await screen.findByText(/^Ali Kaya için grup açıldı\. Rıza isteği henüz gönderilmedi: aileden biri kodla katılınca hasta sayfasından gönderirsiniz\.$/)).toBeTruthy();
    /* The same code stays on screen; a second one would end it. */
    expect(screen.getByText("K7Q 4MZ")).toBeTruthy();
    expect((screen.getByLabelText("Katılacak kişinin rolü") as HTMLSelectElement).value).toBe("caregiver");
    expect(fake.callsOf("org_create_family_invite")).toEqual([{ p_group_id: "g-9", p_role: "caregiver" }]);
    expect(await screen.findByText(/aileden kimse gruba katılmadı/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Hasta grubuna git" }).getAttribute("href")).toBe("/console/patients/g-9");
  });

  it("sends the user to the settings while the data processing agreement is open", async () => {
    fake.state.rpcs.org_create_patient_group = () => {
      throw new DbError("ORG_DPA_REQUIRED");
    };
    await start();
    type("Ad soyad", "Ali Kaya");
    click("Hasta grubunu aç");
    expect((await screen.findByRole("link", { name: "Ayarlara git" })).getAttribute("href")).toBe("/console/settings");
  });
});

describe("a shift of a deleted caregiver account", () => {
  it("stays in the patient's list", async () => {
    fake.state.rpcs.console_group_detail = ({ p_group_id }) => {
      const detail = detailJson(String(p_group_id));
      return { ...detail, shifts: detail.shifts.map((shift) => ({ ...shift, caregiver_user_id: null })) };
    };
    await renderConsole(PAGE);
    expect(await screen.findByText("Hesabı silinen bakıcı")).toBeTruthy();
  });
});

describe("editing the patient record", () => {
  const openEdit = async (role: "owner" | "manager" | "coordinator" = "coordinator") => {
    await renderConsole("/console/patients/g-1", role);
    click(await screen.findByRole("button", { name: "Hasta kaydını düzenle" }).then(() => "Hasta kaydını düzenle"));
    return within(screen.getByRole("dialog"));
  };
  const save = (dialog: ReturnType<typeof within>) => fireEvent.click(dialog.getByRole("button", { name: "Kaydet" }));
  const patientWrites = () => fake.state.writes.filter((write) => write.table === "org_patients");

  it("writes only the fields that changed and never touches a location it cannot see", async () => {
    const dialog = await openEdit();
    expect((dialog.getByLabelText("Ad soyad") as HTMLInputElement).value).toBe("Hatice Yıldırım");
    fireEvent.change(dialog.getByLabelText("Adres (isteğe bağlı)"), { target: { value: "  Moda Cad. 12,  Kadıköy " } });
    save(dialog);
    expect(await screen.findByText("Hasta kaydı güncellendi.")).toBeTruthy();
    expect(patientWrites()).toEqual([{ table: "org_patients", kind: "update", values: { address_line: "Moda Cad. 12, Kadıköy" }, ids: ["p-1"] }]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("sends a new location as a pair, and removes a stored one only when asked", async () => {
    fake.state.tables.org_patients = [patientRow("1", "Hatice Yıldırım", { has_geo: true })];
    const dialog = await openEdit("owner");
    expect(dialog.getByText(/konum kayıtlı; güvenlik nedeniyle burada gösterilmez/)).toBeTruthy();
    fireEvent.change(dialog.getByLabelText("Enlem"), { target: { value: "95" } });
    save(dialog);
    expect(dialog.getByText(/Enlemi −90 ile 90 arasında/)).toBeTruthy();
    expect(patientWrites()).toEqual([]);
    fireEvent.change(dialog.getByLabelText("Enlem"), { target: { value: "40,99" } });
    fireEvent.change(dialog.getByLabelText("Boylam"), { target: { value: "29.03" } });
    save(dialog);
    await screen.findByText("Hasta kaydı güncellendi.");
    expect(patientWrites()[0]?.values).toEqual({ geo_lat: 40.99, geo_lng: 29.03 });
    cleanup();
    const again = await openEdit("owner");
    fireEvent.click(again.getByLabelText("Kayıtlı konumu sil"));
    save(again);
    await waitFor(() => expect(patientWrites()).toHaveLength(2));
    expect(patientWrites()[1]?.values).toEqual({ geo_lat: null, geo_lng: null });
  });

  it("does not call a write that row security answered with nothing a success", async () => {
    fake.state.onWrite = () => false;
    const dialog = await openEdit();
    fireEvent.change(dialog.getByLabelText("Ad soyad"), { target: { value: "Hatice Yıldırım Kaya" } });
    save(dialog);
    expect(await dialog.findByText("Bu kayıt artık yok. Sayfayı yenileyip listeyi kontrol edin.")).toBeTruthy();
    expect(screen.queryByText("Hasta kaydı güncellendi.")).toBeNull();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("sends nothing when nothing changed, and is not offered for a patient that left", async () => {
    const dialog = await openEdit();
    save(dialog);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(patientWrites()).toEqual([]);
    cleanup();
    fake.state.tables.org_patients = [patientRow("1", "Hatice Yıldırım", { status: "archived" })];
    await renderConsole("/console/patients/g-1", "owner");
    await screen.findByRole("heading", { name: "Hatice Yıldırım" });
    expect(screen.queryByRole("button", { name: "Hasta kaydını düzenle" })).toBeNull();
  });
});
