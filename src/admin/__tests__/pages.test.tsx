import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { adminI18n } from "../i18n";
import { Pages } from "../Pages";
import { navigate } from "../router";
import { AdminApiError, type AdminCall, type AdminRequest } from "../services/call";

const ORG = "11111111-1111-4111-8111-111111111111";
const LEAD = "22222222-2222-4222-8222-222222222222";
const summary = {
  id: ORG, name: "Güneş Bakım", legalName: "Güneş Bakım AŞ", orgType: "care_home", facilityMode: false,
  contractState: "active", endsOn: null, seatLimit: 10, activeStaff: 4, personCount: 9, consentedCount: 7, lastMonth: null,
  hasOwner: false, isDemo: false,
};
const detail = {
  ...summary, taxId: null, contactEmail: "kvkk@example.test", currency: "TRY", createdAt: "2027-01-01T00:00:00Z",
  dpaAcceptedAt: null, carerStepFrom: null, facilityEnabled: true, salesNote: null, owners: [], ownerInvite: null, invoices: [],
  contracts: [{ id: "c1", isTrial: false, currency: "TRY", patientPrice: 100, seatLimit: 10, startsOn: "2027-01-01", endsOn: null, graceDays: 14 }],
};
const lead = {
  id: LEAD, orgName: "Yeni Huzurevi", contactName: "Ayşe", email: "ayse@example.test", phone: null, orgType: "nursing_home",
  patientBand: null, staffBand: null, formNote: null, createdAt: "2027-02-01T00:00:00Z", status: "new", note: null, orgId: null,
};
const invoiceRow = {
  orgId: ORG, orgName: "Güneş Bakım", orgExists: true, patientMonths: 10, unitPrice: 500, net: 5000, vat: 1000, total: 6000, currency: "TRY",
  invoiceNo: null, invoicedAt: null, paidAt: null, note: null,
};

const REPLIES: Record<string, unknown> = {
  "overview.get": {
    newLeads: 2, endingContracts: 1, unpaidInvoices: 1, unpaidTotals: [{ currency: "TRY", total: 1200 }],
    orgs: { open: 3, trial: 2, people: 21 }, users: { total: 140, recent: 12 }, members: { plus: 4, pro: 6, trial: 1 },
    billing: { month: "2027-02-01", estimated: true, rows: [invoiceRow] },
    ending: [{ orgId: ORG, orgName: "Güneş Bakım", endsOn: "2027-03-01" }],
    leads: [{ id: LEAD, orgName: "Yeni Huzurevi", contactName: "Ayşe", createdAt: "2027-02-01T00:00:00Z", status: "new" }],
  },
  "growth.series": {
    buckets: ["2027-02-01", "2027-02-02", "2027-02-03"],
    series: Object.fromEntries(["users", "orgs", "people", "leads", "trials"].map((kind, i) => [kind, { added: [1, 0, 4 + i], total: [21, 21, 25 + i], previous: 3 }])),
  },
  "storecodes.list": {
    isConfigured: true, downloaded: ["b1"],
    products: [
      {
        id: "p1", productId: "premuri_pro_monthly", name: "Pro Aylık",
        offers: [{
          id: "o1", name: "Tanıtım", mode: "FREE_TRIAL", duration: "ONE_MONTH", periods: 1, isActive: true, totalCodes: 1500,
          custom: [{ id: "c1", code: "PREMURI30", count: 1000, expiresOn: null, isActive: true }],
          batches: ["b1", "b2"].map((id) => ({ id, count: 250, createdAt: "2027-01-02T00:00:00Z", expiresOn: "2027-05-01", environment: "PRODUCTION", isActive: true })),
        }],
      },
      { id: "p2", productId: "premuri_plus_monthly", name: "Plus Aylık", offers: [] },
    ],
  },
  "orgs.list": { orgs: [summary, { ...summary, id: "d", name: "Demo Kurum", isDemo: true, orgType: "home_care" }] },
  "orgs.get": detail,
  "orgs.delete_preview": { staff: 1, people: 3, groups: 3, groupsWithFamily: 1, unpaidInvoices: 2 },
  "orgs.create": { orgId: ORG, created: true, duplicate: null, owner: "invited" },
  "leads.list": { leads: [lead] },
  "billing.month": { month: "2027-01-01", estimated: false, rows: [invoiceRow] },
};

const call = vi.fn(async (request: AdminRequest) => {
  const reply = REPLIES[request.action] ?? {};
  if (reply instanceof Error) throw reply;
  return reply;
});
const sent = (action: string) => call.mock.calls.map(([request]) => request).filter((request) => request.action === action);

function open(path: string) {
  window.history.replaceState(null, "", path);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <I18nextProvider i18n={adminI18n}>
      <QueryClientProvider client={client}>
        <Pages call={call as unknown as AdminCall} email="a@example.test" onSignOut={vi.fn()} />
      </QueryClientProvider>
    </I18nextProvider>,
  );
}

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name, hidden: true }));

beforeEach(() => {
  call.mockClear();
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
  };
});
afterEach(cleanup);

describe("store codes", () => {
  it("shows an offer with its codes, and hands a batch out only once", async () => {
    open("/kodlar");
    const card = within(await screen.findByRole("region", { name: "Tanıtım" }));
    expect(card.getByText("1 ay · Ücretsiz")).toBeTruthy();
    expect(card.getByText("PREMURI30")).toBeTruthy();
    expect(card.getByText("Süresiz")).toBeTruthy();
    expect(card.getByText("İndirildi")).toBeTruthy();
    expect(card.getAllByRole("button", { name: "İndir" })).toHaveLength(1);
    expect(within(screen.getByRole("region", { name: "Teklifi olmayan ürünler" })).getByText("Plus Aylık")).toBeTruthy();
  });

  it("makes a custom code for the offer", async () => {
    open("/kodlar");
    await screen.findByRole("region", { name: "Tanıtım" });
    click("Özel kod");
    type("Kod", "yaz 27");
    type("Adet", "100");
    type("Gerekçe", "Kampanya");
    click("Üret");
    await waitFor(() => expect(sent("storecodes.create_custom")).toEqual([
      { action: "storecodes.create_custom", input: { offerId: "o1", code: "YAZ27", count: 100, expiresOn: null }, reason: "Kampanya" },
    ]));
  });
});

describe("overview", () => {
  it("draws the growth of users, then of organisations, and reads another period", async () => {
    open("/");
    const chart = await screen.findByRole("group", { name: "Kullanıcı, son 30 gün" });
    expect(screen.getByText("+5")).toBeTruthy();
    fireEvent.keyDown(chart, { key: "End" });
    expect(screen.getByRole("status").textContent).toContain("3 Şubat 2027 · sürüyor25 Toplam+4 Yeni");
    fireEvent.keyDown(chart, { key: "ArrowLeft" });
    expect(screen.getByRole("status").textContent).toContain("2 Şubat 2027");
    click("Kurum");
    expect(screen.getByRole("group", { name: "Kurum, son 30 gün" })).toBeTruthy();
    expect(screen.getByText("+6")).toBeTruthy();
    click("12 hafta");
    await screen.findByRole("group", { name: "Kurum, son 12 hafta" });
    expect(sent("growth.series").map(({ input }) => input)).toEqual([{ range: "days" }, { range: "weeks" }]);
  });

  it("links each waiting count to its list", async () => {
    open("/");
    await screen.findByText("Yeni başvuru");
    const href = (name: RegExp) => screen.getByRole("link", { name }).getAttribute("href");
    expect(href(/Yeni başvuru/)).toBe("/basvurular?status=new");
    expect(href(/60 günde biten sözleşme/)).toBe("/tahsilat?view=contracts");
    expect(href(/Ödenmemiş fatura/)).toBe("/tahsilat?view=unpaid");
  });

  it("shows the running month with VAT, the open organisations and the latest leads", async () => {
    open("/");
    const link = await screen.findByRole("link", { name: /Bu ay beklenen/ });
    expect(link.textContent?.replace(/\s/g, " ")).toContain("₺6.000,00KDV hariç ₺5.000,00");
    expect(screen.getByRole("link", { name: /Açık kurum/ }).textContent).toContain("2 tanesi deneme");
    expect(screen.getByRole("link", { name: /Ücretli üye/ }).textContent).toContain("10");
    const row = within(screen.getByRole("table", { name: /Bu ayın kurum ödemeleri/ })).getByRole("row", { name: /Güneş Bakım/ });
    expect(within(row).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["10", "₺500,00", "₺5.000,00", "₺1.000,00", "₺6.000,00"]);
    expect(within(screen.getByRole("table", { name: "Son başvurular" })).getByText(/Yeni Huzurevi/)).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Tarih" })).toBeTruthy();
  });

  it("offers a retry when the server does not answer", async () => {
    call.mockRejectedValueOnce(new AdminApiError("NETWORK"));
    open("/");
    await screen.findByText("Sunucuya ulaşılamadı. Bağlantınızı denetleyin.");
    click("Yeniden dene");
    await screen.findByText("Yeni başvuru");
  });
});

describe("organisations", () => {
  it("filters by demo mark and warns when type and facility mode disagree", async () => {
    open("/kurumlar");
    await screen.findByRole("link", { name: "Güneş Bakım" });
    expect(screen.getByText("Tesis kipiyle uyuşmuyor")).toBeTruthy();
    type("Demo", "only");
    expect(screen.queryByRole("link", { name: "Güneş Bakım" })).toBeNull();
    expect(screen.getByRole("link", { name: "Demo Kurum" })).toBeTruthy();
    type("Tür", "care_home");
    expect(screen.getByText("Bu süzgeçlere uyan kayıt yok.")).toBeTruthy();
  });

  it("changes the facility mode only after the organisation name and a reason", async () => {
    open(`/kurumlar/${ORG}`);
    await screen.findByRole("heading", { name: "Güneş Bakım" });
    click("Tesis kipini aç");
    expect(sent("orgs.set_facility_mode")).toHaveLength(0);
    type("Gerekçe", "Kurum istedi");
    type("Onaylamak için Güneş Bakım yazın", "Güneş Bakım");
    click("Değiştir");
    await screen.findByText("Kaydedildi.");
    expect(sent("orgs.set_facility_mode")).toEqual([
      { action: "orgs.set_facility_mode", input: { orgId: ORG, enabled: true }, reason: "Kurum istedi" },
    ]);
  });

  it("deletes an organisation after its numbers, its name and a reason, and leaves the page", async () => {
    open(`/kurumlar/${ORG}`);
    await screen.findByRole("heading", { name: "Güneş Bakım" });
    click("Kurumu sil");
    await screen.findByText("Yakını olan grup");
    expect(screen.getByText("Ödenmemiş 2 fatura kaydı var.")).toBeTruthy();
    type("Gerekçe", "Deneme kurumu");
    type("Onaylamak için Güneş Bakım yazın", "Güneş");
    const confirm = () => screen.getAllByRole("button", { name: "Kurumu sil", hidden: true }).at(-1) as HTMLButtonElement;
    expect(confirm().disabled).toBe(true);
    type("Onaylamak için Güneş Bakım yazın", "Güneş Bakım");
    fireEvent.click(confirm());
    await screen.findByText("Kurum silindi.");
    expect(window.location.pathname).toBe("/kurumlar");
    expect(sent("orgs.delete")).toEqual([
      { action: "orgs.delete", input: { orgId: ORG, confirmName: "Güneş Bakım" }, reason: "Deneme kurumu" },
    ]);
    // the page of the deleted organisation must not ask for it again
    expect(sent("orgs.get")).toHaveLength(1);
    expect(sent("orgs.delete_preview")).toHaveLength(1);
  });

  it("invites the first owner after a confirmation", async () => {
    open(`/kurumlar/${ORG}`);
    await screen.findByRole("heading", { name: "Güneş Bakım" });
    type("Sahip e-postası", "yanlis");
    click("Davet gönder");
    expect(screen.getByText("Geçerli bir e-posta yazın.")).toBeTruthy();
    type("Sahip e-postası", " sahip@example.test ");
    click("Davet gönder");
    type("Gerekçe", "İlk sahip");
    type("Onaylamak için Güneş Bakım yazın", "Güneş Bakım");
    fireEvent.click(screen.getAllByRole("button", { name: "Davet gönder", hidden: true }).at(-1) as HTMLElement);
    await waitFor(() => expect(sent("orgs.invite_owner")).toEqual([
      { action: "orgs.invite_owner", input: { orgId: ORG, email: "sahip@example.test" }, reason: "İlk sahip" },
    ]));
  });

  it("confirms a new price before sending it", async () => {
    open(`/kurumlar/${ORG}`);
    await screen.findByRole("heading", { name: "Güneş Bakım" });
    click("Yeni fiyat ya da süre");
    type("Bakılan kişi başı aylık fiyat", "120,50");
    click("Devam");
    type("Gerekçe", "Yeni fiyat");
    type("Onaylamak için Güneş Bakım yazın", "Güneş Bakım");
    click("Sözleşmeyi ekle");
    await waitFor(() => expect(sent("orgs.add_contract")).toHaveLength(1));
    expect(sent("orgs.add_contract")[0]?.input).toMatchObject({ orgId: ORG, currency: "TRY", patientPrice: 120.5, seatLimit: 10 });
  });

  it("opens a trial from a lead with the form filled, and says that the owner was invited", async () => {
    open(`/kurumlar/yeni?lead=${LEAD}`);
    await waitFor(() => expect((screen.getByLabelText("Kurum adı") as HTMLInputElement).value).toBe("Yeni Huzurevi"));
    click("Deneme kurumu aç");
    await screen.findByText("Kurum açıldı.");
    expect(screen.getByText(/ayse@example.test adresine davet gönderildi/)).toBeTruthy();
    expect(sent("orgs.create")[0]?.input).toMatchObject({ kind: "trial", leadId: LEAD, ownerEmail: "ayse@example.test", orgType: "nursing_home" });
    expect(sent("orgs.create")).toHaveLength(1);
  });

  it("opens a paid organisation with the typed price per person and no plan to choose", async () => {
    open("/kurumlar/yeni");
    expect(screen.queryByLabelText(/plan/i)).toBeNull();
    type("Kurum adı", "Yeni Kurum");
    type("Ticari unvan", "Yeni Kurum AŞ");
    type("KVKK iletişim e-postası", "kvkk@example.test");
    type("Bakılan kişi başı aylık fiyat", "500");
    type("Başlangıç", "2027-03-01");
    click("Kurumu aç");
    await waitFor(() => expect(sent("orgs.create")).toHaveLength(1));
    expect(sent("orgs.create")[0]?.input).toMatchObject({
      kind: "paid", contract: { currency: "TRY", patientPrice: 500, seatLimit: 100, startsOn: "2027-03-01", endsOn: null, graceDays: 14 },
    });
    expect(sent("orgs.create")[0]?.input).not.toHaveProperty("plan");
  });

  it("sends nothing while a paid form is incomplete", async () => {
    open("/kurumlar/yeni");
    click("Kurumu aç");
    expect(screen.getByText("İşaretli alanları düzeltin.")).toBeTruthy();
    expect(sent("orgs.create")).toHaveLength(0);
  });
});

describe("leads", () => {
  it("saves status and note", async () => {
    open("/basvurular?status=new");
    fireEvent.click(await screen.findByRole("button", { name: "Yeni Huzurevi" }));
    const dialog = within(screen.getByRole("dialog", { hidden: true }));
    fireEvent.change(dialog.getByLabelText("Durum"), { target: { value: "called" } });
    fireEvent.change(dialog.getByLabelText("Not"), { target: { value: " Arandı " } });
    click("Kaydet");
    await waitFor(() => expect(sent("leads.save")[0]?.input).toEqual({ leadId: LEAD, status: "called", note: "Arandı" }));
  });
});

describe("billing", () => {
  it("keeps the payment date shut until there is an invoice date, and sends no amount", async () => {
    open("/tahsilat?month=2027-01");
    fireEvent.click(await screen.findByRole("button", { name: "Güneş Bakım fatura bilgisi", hidden: true }));
    expect((screen.getByLabelText("Ödeme tarihi") as HTMLInputElement).disabled).toBe(true);
    type("Fatura tarihi", "2027-02-01");
    type("Ödeme tarihi", "2027-02-10");
    click("Kaydet");
    await waitFor(() => expect(sent("billing.save_invoice")).toHaveLength(1));
    expect(sent("billing.save_invoice")[0]?.input).toEqual({ orgId: ORG, month: "2027-01-01", invoiceNo: null, invoicedAt: "2027-02-01", paidAt: "2027-02-10", note: null });
  });

  it("marks the running month as an estimate without invoice buttons", async () => {
    REPLIES["billing.month"] = { month: "2027-02-01", estimated: true, rows: [invoiceRow] };
    open("/tahsilat");
    await screen.findByText(/tutarlar tahminidir/);
    expect(screen.queryByRole("button", { name: "Güneş Bakım fatura bilgisi" })).toBeNull();
    REPLIES["billing.unpaid"] = { rows: [] };
    act(() => navigate("/tahsilat?view=unpaid"));
    await screen.findByText("Ödenmemiş fatura yok.");
  });
});
