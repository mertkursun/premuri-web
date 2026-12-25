import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { consentRow, patientRow } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { renderConsole, click, type } = await import("./renderConsole");
const { clearFlash } = await import("../hooks/flash");

const PEOPLE = [{ user_id: "u-pat", full_name: "Hatice Yıldırım", group_role: "patient" }, { user_id: "u-kiz", full_name: null, group_role: "viewer" }];
const SENT = /Rıza isteği gönderildi/;

beforeEach(() => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.rpcs.org_consent_candidates = () => PEOPLE;
  fake.state.tables.org_patients = [patientRow("1", "Hatice Yıldırım", { status: "pending_consent" })];
  fake.state.tables.org_group_consents = [];
});
afterEach(() => {
  cleanup();
  clearFlash();
});

const refuse = (code: string) => () => {
  throw new DbError(code);
};
const nothingSent = () => {
  expect(fake.callsOf("request_org_consent")).toEqual([]);
  expect(screen.queryByText(SENT)).toBeNull();
};

describe("first consent request on the patient page", () => {
  const open = async () => {
    await renderConsole("/console/patients/g-1", "coordinator");
    fireEvent.click(await screen.findByRole("button", { name: "Uygulamadan rıza iste" }));
    return within(screen.getByRole("dialog", { name: "Uygulama içi rıza isteği" }));
  };

  it("wants a choice, then asks exactly that person", async () => {
    fake.state.rpcs.request_org_consent = () => {
      fake.state.tables.org_group_consents = [consentRow("1", { status: "pending", granted_at: null })];
      return "c-new";
    };
    const dialog = await open();
    fireEvent.click(await dialog.findByRole("button", { name: "Rıza isteği gönder" }));
    expect(dialog.getByRole("alert").textContent).toBe("Bir kişi seçin.");
    nothingSent();
    fireEvent.click(dialog.getByRole("radio", { name: /Adını yazmamış üye.*yasal temsilci/ }));
    fireEvent.click(dialog.getByRole("button", { name: "Rıza isteği gönder" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(fake.callsOf("org_consent_candidates")[0]).toEqual({ p_group_id: "g-1" });
    expect(fake.callsOf("request_org_consent")).toEqual([{ p_group_id: "g-1", p_subject_user_id: "u-kiz" }]);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Uygulamadan rıza iste" })).toBeNull());
  });

  it("explains an empty group and finds a person who joined later", async () => {
    fake.state.rpcs.org_consent_candidates = () => [];
    const dialog = await open();
    expect(await dialog.findByText(/aileden kimse gruba katılmadı/)).toBeTruthy();
    expect(dialog.queryByRole("button", { name: "Rıza isteği gönder" })).toBeNull();
    fake.state.rpcs.org_consent_candidates = () => PEOPLE;
    fireEvent.click(dialog.getByRole("button", { name: "Yeniden kontrol et" }));
    expect(await dialog.findByRole("radio", { name: /Hatice Yıldırım/ })).toBeTruthy();
    nothingSent();
  });

  it.each([
    ["ORG_CONSENT_EXISTS", /zaten etkin bir rıza ya da bekleyen bir istek var/],
    ["ORG_CONTRACT_INACTIVE", /Kurum sözleşmesi etkin değil/],
  ])("explains %s from the list and offers no sending", async (code, text) => {
    fake.state.rpcs.org_consent_candidates = refuse(code);
    const dialog = await open();
    expect(await dialog.findByText(text)).toBeTruthy();
    expect(dialog.queryByRole("button", { name: "Rıza isteği gönder" })).toBeNull();
    nothingSent();
  });

  it("does not look sent when the request itself is refused", async () => {
    fake.state.rpcs.request_org_consent = refuse("ORG_CONTRACT_INACTIVE");
    const dialog = await open();
    fireEvent.click(await dialog.findByRole("radio", { name: /Hatice Yıldırım/ }));
    fireEvent.click(dialog.getByRole("button", { name: "Rıza isteği gönder" }));
    expect(await dialog.findByText(/Kurum sözleşmesi etkin değil/)).toBeTruthy();
    expect(screen.queryByText(SENT)).toBeNull();
  });
});

describe("consent in the new patient wizard", () => {
  const toConsent = async () => {
    fake.state.rpcs.org_create_patient_group = () => ({ group_id: "g-9", org_patient_id: "p-9" });
    await renderConsole("/console/patients/new", "coordinator");
    await screen.findByLabelText("Ad soyad");
    type("Ad soyad", "Ali Kaya");
    click("Hasta grubunu aç");
    await screen.findByText("Rıza nasıl alınacak?");
  };

  it("does not try to send in the consent step: nobody can have joined yet", async () => {
    fake.state.rpcs.request_org_consent = () => "c-new";
    await toConsent();
    expect(await screen.findByText(/Önce aile davet kodunu verin/)).toBeTruthy();
    expect(screen.queryByRole("radio", { name: /Hatice Yıldırım/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Rıza isteği gönder" })).toBeNull();
    expect(fake.callsOf("org_consent_candidates")).toEqual([]);
    nothingSent();
  });

  it("sends from the last step once somebody has joined", async () => {
    fake.state.rpcs.request_org_consent = () => "c-new";
    fake.state.rpcs.org_consent_candidates = () => [];
    await toConsent();
    click("Kodu sonra oluşturacağım, devam et");
    expect(await screen.findByText(/^Ali Kaya için grup açıldı\. Rıza isteği henüz gönderilmedi/)).toBeTruthy();
    await screen.findByText(/aileden kimse gruba katılmadı/);
    nothingSent();
    fake.state.rpcs.org_consent_candidates = () => PEOPLE;
    fireEvent.click(await screen.findByRole("button", { name: "Yeniden kontrol et" }));
    fireEvent.click(await screen.findByRole("radio", { name: /Hatice Yıldırım/ }));
    click("Rıza isteği gönder");
    expect(await screen.findByText(SENT)).toBeTruthy();
    expect(fake.callsOf("request_org_consent")).toHaveLength(1);
    expect(screen.queryByText(/henüz gönderilmedi/)).toBeNull();
  });
});
