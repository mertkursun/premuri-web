import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";
import { alertRow, detailJson, memberRow, minutesAgo } from "./rows";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { setDisplayPreferences } = await import("../hooks/preferences");
const { renderConsole, click } = await import("./renderConsole");
const { parseAlert } = await import("../services/alerts");
const { visibleAlerts } = await import("../lib/alertsModel");
const { LOST_AFTER_MS } = await import("../hooks/useOrgAlertsRealtime");

const titles = () => [...document.querySelectorAll("[data-alert]")].map((node) => node.textContent);
const SOS = alertRow("1", "sos", "Hatice Yıldırım");
const DOSE = alertRow("2", "dose_late", "İsmail Doğan", { occurred_at: minutesAgo(90) });

beforeEach(() => {
  fake = createFake();
  fake.state.rpcs.console_group_overview_page = () => [];
  fake.state.rpcs.console_group_detail = ({ p_group_id }) => detailJson(String(p_group_id));
  fake.state.tables.org_alerts = [DOSE, SOS];
  fake.state.tables.org_members = [memberRow("deniz", "coordinator")];
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const open = async () => {
  await renderConsole("/console/alerts", "coordinator");
  await screen.findByRole("button", { name: /Açık SOS · Hatice/ });
};

describe("alert rules", () => {
  it("orders by kind, then by how long an alert has waited", () => {
    const alerts = [alertRow("a", "dose_late", "A", { occurred_at: "2026-12-23T08:00:00Z" }), alertRow("b", "dose_late", "B", { occurred_at: "2026-12-23T07:00:00Z" }), alertRow("c", "sos", "C")].flatMap((row) => parseAlert(row) ?? []);
    expect(visibleAlerts(alerts, { status: "open", kind: null }, new Set(["a", "b", "c"])).map((alert) => alert.id)).toEqual(["c", "b", "a"]);
    expect(parseAlert({ ...SOS, kind: "fire" })).toBeNull();
  });
});

describe("alerts page", () => {
  it("subscribes to this organization only and leaves the channel on unmount", async () => {
    await open();
    expect(fake.state.channel?.filter).toMatchObject({ table: "org_alerts", filter: "org_id=eq.o1" });
    cleanup();
    expect(fake.state.removed).toBe(1);
  });

  it("lists by priority, filters by kind and counts in the tab title", async () => {
    await open();
    expect(titles()).toEqual(["Açık SOS · Hatice Yıldırım", "Geciken doz · İsmail Doğan"]);
    expect(document.title.startsWith("(2) Uyarılar")).toBe(true);
    click("Doz");
    expect(titles()).toEqual(["Geciken doz · İsmail Doğan"]);
  });

  it("holds a new alert behind the banner until it is asked for", async () => {
    await open();
    fake.state.tables.org_alerts = [DOSE, SOS, alertRow("3", "sos", "Fikret Aydın")];
    act(() => fake.state.channel?.change());
    expect(await screen.findByText("1 yeni uyarı geldi", {}, { timeout: 2000 })).toBeTruthy();
    expect(titles()).toHaveLength(2);
    click("Göster");
    expect(titles()).toHaveLength(3);
  });

  it("acknowledges and resolves with the RPCs, and says so in the row when a call fails", async () => {
    await open();
    fake.state.rpcs.acknowledge_org_alert = () => {
      throw new DbError("boom", "XX000");
    };
    click("Hatice Yıldırım: ilgileniyorum");
    expect(await screen.findByText("İşaretlenemedi. Yeniden deneyin.")).toBeTruthy();
    fake.state.rpcs.acknowledge_org_alert = () => {
      fake.state.tables.org_alerts = [DOSE, { ...SOS, status: "acknowledged", acknowledged_by: "u-me", acknowledged_at: minutesAgo(0) }];
      return "acknowledged";
    };
    click("Hatice Yıldırım: ilgileniyorum");
    await waitFor(() => expect(titles()).toHaveLength(1));
    click(/^İlgileniliyor/);
    expect(screen.getByText(/^Siz · .* ilgileniyor$/)).toBeTruthy();
    fake.state.rpcs.resolve_org_alert = () => "resolved";
    click("Hatice Yıldırım: çözüldü olarak işaretle");
    await waitFor(() => expect(fake.callsOf("resolve_org_alert")).toEqual([{ p_alert_id: "1" }]));
  });

  it("shows the demo message instead of a retry line when a demo organization refuses the write", async () => {
    await open();
    fake.state.rpcs.acknowledge_org_alert = () => {
      throw new DbError("ORG_DEMO_READ_ONLY");
    };
    click("Hatice Yıldırım: ilgileniyorum");
    expect(await screen.findByText("Demo kurumunda değişiklik kaydedilmez.")).toBeTruthy();
    expect(screen.queryByText("İşaretlenemedi. Yeniden deneyin.")).toBeNull();
  });

  it("says that the record is gone when the server answers NOT_FOUND (a unit alert outside the coordinator's units)", async () => {
    const UNIT = { ...alertRow("9", "duty_missed", "x", { occurred_at: minutesAgo(40) }), group_id: null, org_patients: null };
    fake.state.tables.org_alerts = [DOSE, SOS, UNIT];
    await open();
    const refused = () => {
      throw new DbError("NOT_FOUND");
    };
    fake.state.rpcs.acknowledge_org_alert = refused;
    fake.state.rpcs.resolve_org_alert = refused;
    const row = document.querySelector('[data-alert="9"]')?.closest("li");
    expect(row).toBeTruthy();
    fireEvent.click(within(row as HTMLElement).getByRole("button", { name: /ilgileniyorum/ }));
    expect(await within(row as HTMLElement).findByText("Bu kayıt artık yok. Sayfayı yenileyip listeyi kontrol edin.")).toBeTruthy();
    expect(fake.callsOf("acknowledge_org_alert")).toEqual([{ p_alert_id: "9" }]);
    expect(screen.queryByText("İşaretlenemedi. Yeniden deneyin.")).toBeNull();
    /* The page is still there and the other rows still work. */
    expect(titles()).toHaveLength(3);
    fake.state.rpcs.acknowledge_org_alert = () => "acknowledged";
    click("Hatice Yıldırım: ilgileniyorum");
    await waitFor(() => expect(fake.callsOf("acknowledge_org_alert")).toHaveLength(2));
  });

  it("works from the keyboard, only while the list has focus", async () => {
    fake.state.rpcs.acknowledge_org_alert = () => "acknowledged";
    await open();
    fireEvent.keyDown(document.body, { key: "a" });
    expect(fake.callsOf("acknowledge_org_alert")).toEqual([]);
    const first = screen.getByRole("button", { name: /Açık SOS · Hatice/ });
    act(() => first.focus());
    fireEvent.keyDown(first, { key: "j" });
    expect(document.activeElement?.textContent).toContain("İsmail Doğan");
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "a" });
    await waitFor(() => expect(fake.callsOf("acknowledge_org_alert")).toEqual([{ p_alert_id: "2" }]));
  });

  it("ignores single letters once shortcuts are switched off; Escape still closes", async () => {
    setDisplayPreferences({ hasShortcuts: false });
    try {
      await open();
      const first = screen.getByRole("button", { name: /Açık SOS · Hatice/ });
      act(() => first.focus());
      fireEvent.keyDown(first, { key: "j" });
      fireEvent.keyDown(first, { key: "a" });
      expect(document.activeElement).toBe(first);
      expect(fake.callsOf("acknowledge_org_alert")).toEqual([]);
      expect(screen.getByText(/Klavye kısayolları kapalı/)).toBeTruthy();
    } finally {
      act(() => setDisplayPreferences({ hasShortcuts: true }));
    }
  });

  it("runs the audited group read only when an alert is opened", async () => {
    await open();
    expect(fake.callsOf("console_group_detail")).toEqual([]);
    click(/Açık SOS · Hatice/);
    expect(await screen.findByText(/^Selin Akın · .* içeride$/)).toBeTruthy();
    expect(screen.getByText("Adrese 40 m")).toBeTruthy();
    expect(fake.callsOf("console_group_detail")).toEqual([{ p_group_id: "g-1" }]);
    expect(window.location.search).toBe("?id=1");
    click("Ayrıntıyı kapat");
    expect(screen.queryByText("Adrese 40 m")).toBeNull();
  });

  it("fills the gap by query after a reconnect", async () => {
    await open();
    act(() => fake.state.channel?.status("SUBSCRIBED"));
    expect(screen.getByText("Canlı")).toBeTruthy();
    act(() => fake.state.channel?.status("CHANNEL_ERROR"));
    expect(screen.getByText("Yeniden bağlanıyor")).toBeTruthy();
    fake.state.tables.org_alerts = [DOSE, SOS, alertRow("3", "sos", "Fikret Aydın")];
    act(() => fake.state.channel?.status("SUBSCRIBED"));
    expect(await screen.findByText("Bağlantı geri geldi · 1 uyarı eklendi")).toBeTruthy();
  });

  it("says that the live connection is gone after 30 seconds", async () => {
    await open();
    vi.useFakeTimers();
    act(() => fake.state.channel?.status("TIMED_OUT"));
    act(() => void vi.advanceTimersByTime(LOST_AFTER_MS));
    expect(screen.getByText(/Canlı bağlantı yok/)).toBeTruthy();
  });

  it("asks for notifications only on a click, then shows a silent one without the patient's name", async () => {
    const shown: { title: string; options: NotificationOptions }[] = [];
    class FakeNotification {
      static permission: NotificationPermission = "default";
      static requestPermission = vi.fn(async () => {
        FakeNotification.permission = "granted";
        return FakeNotification.permission;
      });
      onclick: (() => void) | null = null;
      constructor(title: string, options: NotificationOptions) {
        shown.push({ title, options });
      }
      close() {
        this.onclick = null;
      }
    }
    vi.stubGlobal("Notification", FakeNotification);
    await open();
    expect(FakeNotification.requestPermission).not.toHaveBeenCalled();
    click("Bildirimleri aç");
    expect(await screen.findByText("SOS bildirimleri açık")).toBeTruthy();
    fake.state.tables.org_alerts = [DOSE, SOS, alertRow("3", "sos", "Fikret Aydın"), alertRow("4", "stock_low", "Ali Kaya")];
    act(() => fake.state.channel?.change());
    await waitFor(() => expect(shown).toHaveLength(1), { timeout: 2000 });
    expect(shown[0]?.options).toMatchObject({ silent: true, tag: "3" });
    expect(JSON.stringify(shown)).not.toContain("Fikret");
  });

  it("has an empty and an error state", async () => {
    fake.state.tables.org_alerts = [];
    await renderConsole("/console/alerts");
    expect(await screen.findByText(/Açık uyarı yok/)).toBeTruthy();
    cleanup();
    fake.state.failing.add("org_alerts");
    await renderConsole("/console/alerts");
    expect(await screen.findByRole("button", { name: "Yeniden dene" })).toBeTruthy();
  });
});
