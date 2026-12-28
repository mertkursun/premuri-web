import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FileError } from "../lib/import/types";
import { readTable, readText } from "../lib/import/readTable";
import type { ParseReply, ParseRequest } from "../lib/import/parseFile";
import type { ConsoleRole, OrgMembership } from "../types/org";
import { createFake, DbError } from "./fakeSupabase";
import { homePatient, recordRow, seedImport, seedShape, type ImportServerOptions, type Shape } from "./importServer";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { click, renderConsole } = await import("./renderConsole");
await Promise.all(Object.values(import.meta.glob("../routes/org/facility/{ResidentsPage,StructurePage}.tsx")).map((load) => load()));

/** jsdom has no workers: the same reader, on this thread. */
class PageWorker {
  onmessage: ((event: { data: ParseReply }) => void) | null = null;
  onerror: (() => void) | null = null;
  terminate(): void {
    this.onmessage = null;
  }
  postMessage(data: ParseRequest): void {
    const read = async () => (data.type === "file" ? readTable(new Uint8Array(data.bytes)) : readText(data.text));
    read().then((sheets) => this.onmessage?.({ data: { ok: true, sheets } }), (error: unknown) => this.onmessage?.({ data: { ok: false, code: error instanceof FileError ? error.code : "FILE_UNREADABLE" } }));
  }
}

const open = (shape: Shape, path: string, options: ImportServerOptions = {}, role: ConsoleRole = "owner", org: Partial<OrgMembership> = {}) => {
  seedShape(fake, shape);
  seedImport(fake, options);
  return renderConsole(path, role, org);
};
const heading = (name: string | RegExp) => screen.findByRole("heading", { level: 2, name });
const give = async (lines: readonly string[]) => {
  await waitFor(() => expect(document.querySelector('input[type="file"]')).not.toBeNull());
  const file = new File([`\uFEFF${lines.join("\n")}`], "liste.csv", { type: "text/csv" });
  fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [file] } });
  await heading("Sütunları eşleyin");
};
const preview = async () => {
  click(/satırı önizle/);
  await heading(/gözden geçirin/);
};
const toConfirm = async () => {
  await waitFor(() => expect(screen.getByRole("button", { name: "Onaya geç" }).matches(":disabled, [aria-disabled=true]")).toBe(false));
  click("Onaya geç");
  await heading("Aktarımı onaylayın");
};
const agreeAndRun = (button: RegExp) => {
  fireEvent.click(screen.getByRole("checkbox"));
  click(button);
};
const args = (name: string) => fake.callsOf(name) as Record<string, unknown>[];
const names = (count: number) => ["Dosya No;Hasta", ...Array.from({ length: count }, (_, index) => `H-${index};Örnek Kişi ${index}`)];
const RESIDENTS = ["Dosya No;Sakin;Kat;Oda No;Yatak", "S-1;Örnek Çınar;1. Kat;101;B", "S-2;Örnek Işık;5. Kat;501;A"];

beforeEach(() => {
  fake = createFake();
  vi.stubGlobal("Worker", PageWorker);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("where the import can be seen", () => {
  it.each([["the switch is off", { isOpen: false }], ["the server has no such function", null]] as const)("nothing changes while %s", async (_name, options) => {
    seedShape(fake, "care");
    if (options) seedImport(fake, options);
    else fake.state.rpcs.org_import_state = () => { throw new DbError("no function", "PGRST202"); };
    await renderConsole("/console/residents");
    await screen.findByText("Ayten Demir");
    await waitFor(() => expect(args("org_import_state")).not.toHaveLength(0));
    expect(screen.queryByText("Listeden aktar")).toBeNull();
    cleanup();
    await renderConsole("/console/import");
    await waitFor(() => expect(screen.queryByText("Hangi listeyi aktarıyorsunuz?")).toBeNull());
    expect(screen.queryByRole("heading", { level: 1, name: "Listeden aktar" })).toBeNull();
  });

  it.each([
    ["care", "/console/residents", "residents"], ["care", "/console/facility/structure", "structure"], ["nursing", "/console/staff", "staff"], ["home", "/console", "patients"],
  ] as const)("%s: %s leads to the import of %s", async (shape, path, kind) => {
    await open(shape, path);
    const links = await screen.findAllByRole("link", { name: "Listeden aktar" });
    expect(links[0]?.getAttribute("href")).toContain(`kind=${kind}`);
  });

  it("a coordinator gets no button", async () => {
    await open("care", "/console/residents", {}, "coordinator");
    await screen.findByText("Ayten Demir");
    expect(screen.queryByRole("link", { name: "Listeden aktar" })).toBeNull();
  });
});

describe("step 1, by kind of organisation", () => {
  const cards = () => [...document.querySelectorAll(".pc-imp-kind h3")].map((node) => node.textContent);
  it("home care: patients, relatives, staff; no structure", async () => {
    await open("home", "/console/import");
    await heading("Hangi listeyi aktarıyorsunuz?");
    await waitFor(() => expect(cards()).toHaveLength(3));
    expect(cards().join()).toMatch(/Hastalar.*Yakınlar.*Personel/);
  });
  it.each(["care", "nursing"] as const)("%s: structure first, then residents", async (shape) => {
    await open(shape, "/console/import");
    await waitFor(() => expect(cards()).toHaveLength(4));
    expect(cards().join()).toMatch(/Birim, oda, yatak.*Sakinler.*Yakınlar.*Personel/);
  });
  it("mixed: asks for whom before it shows a list", async () => {
    await open("mixed", "/console/import");
    await screen.findByText("Kimler için aktarıyorsunuz?");
    expect(cards()).toHaveLength(0);
    click("Evde bakım hastaları");
    await waitFor(() => expect(cards().join()).toMatch(/Hastalar/));
    click("Tesis sakinleri");
    await waitFor(() => expect(cards().join()).toMatch(/Sakinler/));
  });
});

describe("from file to result", () => {
  it("home care: columns, a corrected cell, the approval and the result; focus goes to every new heading", async () => {
    await open("home", "/console/import?kind=patients");
    await give(["Dosya No;Hasta;TC Kimlik No", "H-1;Örnek Yıldız;x", "H-2;;x"]);
    expect(document.activeElement).toBe(await heading("Sütunları eşleyin"));
    expect(screen.getByText("Kimlik numarası alınmaz. Dosyanızda kalır.")).not.toBeNull();
    await preview();
    await waitFor(() => expect(document.activeElement?.tagName).toBe("H2"));
    const cell = await screen.findByDisplayValue("");
    fireEvent.change(cell, { target: { value: "Örnek Şahin" } });
    fireEvent.blur(cell);
    await screen.findByText(/Düzeltildi/);
    await toConfirm();
    expect(screen.getByText("Kimseye mesaj gitmez")).not.toBeNull();
    click("2 hastayı aktar");
    expect(args("org_import_start")).toHaveLength(0);
    agreeAndRun(/2 hastayı aktar/);
    await heading("Aktarım tamamlandı");
    expect(args("org_import_apply")[0]?.p_rows).toMatchObject([{ row: 2, decision: "create" }, { row: 3, values: { full_name: "Örnek Şahin" } }]);
    expect(JSON.stringify(args("org_import_check"))).not.toContain("TC");
  });

  it("care home: creates what is missing in front of the residents, as one batch", async () => {
    await open("care", "/console/import?kind=residents");
    await give(RESIDENTS);
    await preview();
    await screen.findByText(/1 birim, 1 oda, 1 yatak henüz yok/);
    click("Önce bunları oluştur");
    await screen.findByText(/bu aktarımla oluşacak/);
    await toConfirm();
    agreeAndRun(/Yapıyı ve 2 sakini aktar/);
    await heading("Aktarım tamamlandı");
    const starts = args("org_import_start");
    expect(starts.map((start) => start.p_kind)).toEqual(["structure", "residents"]);
    expect(starts[0]?.p_batch_key).toBe(starts[1]?.p_batch_key);
    expect(JSON.stringify(args("org_import_apply")[0]?.p_rows)).toContain('"service_type":"care"');
  });

  it("mixed: the service of a new unit has to be said before it can be created", async () => {
    await open("mixed", "/console/import?kind=residents");
    await give(RESIDENTS);
    await preview();
    await screen.findByText(/henüz yok/);
    click("Önce bunları oluştur");
    expect(document.activeElement?.closest("[data-open-service]")).not.toBeNull();
    expect(screen.queryByText(/bu aktarımla oluşacak/)).toBeNull();
    click(/Konaklama/);
    click("Önce bunları oluştur");
    await screen.findByText(/bu aktarımla oluşacak/);
    await toConfirm();
    agreeAndRun(/Yapıyı ve 2 sakini aktar/);
    await heading("Aktarım tamamlandı");
    expect(JSON.stringify(args("org_import_apply")[0]?.p_rows)).toContain('"service_type":"residential"');
  });

  it("opens the residents without a bed when the structure is refused", async () => {
    await open("nursing", "/console/import?kind=residents");
    await give(RESIDENTS);
    await preview();
    await screen.findByText(/henüz yok/);
    click("Yataksız aç");
    await toConfirm();
    agreeAndRun(/2 sakini aktar/);
    await heading("Aktarım tamamlandı");
    expect(args("org_import_start").map((start) => start.p_kind)).toEqual(["residents"]);
    expect(JSON.stringify(args("org_import_apply")[0]?.p_rows)).not.toContain("5. Kat");
  });

  it("says which rows stayed out and why", async () => {
    await open("care", "/console/import?kind=residents", { applyRow: (row) => (row.row === 3 ? { status: "error", code: "FACILITY_BED_OCCUPIED", field: "bed", entity_id: null } : null) });
    await give(["Dosya No;Sakin", "S-1;Örnek Çınar", "S-2;Örnek Işık"]);
    await preview();
    await toConfirm();
    agreeAndRun(/2 sakini aktar/);
    await screen.findByText("1 sakin açıldı, 1 satır dışarıda kaldı.");
    expect(within(screen.getByRole("table")).getByText(/Bu yatak dolu/)).not.toBeNull();
  });

  it("a lost connection keeps what is done and goes on with the rest under the same import", async () => {
    await open("home", "/console/import?kind=patients", { onApply: (call) => { if (call === 2) throw new TypeError("Failed to fetch"); } });
    await give(names(250));
    await preview();
    await toConfirm();
    agreeAndRun(/250 hastayı aktar/);
    await screen.findByText(/Bağlantı koptu/);
    click(/satırı sürdür/);
    await heading("Aktarım tamamlandı");
    const sent = args("org_import_apply").map((call) => (call.p_rows as { row: number }[]).map((row) => row.row));
    expect(new Set(sent.flat()).size).toBe(250);
    expect(sent[2]?.[0]).toBe(sent[1]?.[0]);
    expect(new Set(args("org_import_apply").map((call) => call.p_import_id)).size).toBe(1);
  });

  it("undo: a dry run first, then the deletion", async () => {
    await open("home", "/console/import?kind=patients");
    await give(names(2));
    await preview();
    await toConfirm();
    agreeAndRun(/2 hastayı aktar/);
    fireEvent.click(await screen.findByRole("button", { name: "Aktarımı geri al" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Bu aktarımı geri al" }));
    fireEvent.click(await dialog.findByRole("button", { name: /kaydı sil/ }));
    await waitFor(() => expect(args("org_import_undo").map((call) => call.p_dry_run)).toEqual([true, false]));
  });

  it("staff: drafts first, invitations only on request", async () => {
    await open("care", "/console/import?kind=staff");
    fake.state.invoke = async () => ({ data: { created: 1, skipped_existing: 0, skipped_invalid: 0 }, error: null });
    await give(["E-posta;Görev", "ada@example.com;Bakıcı"]);
    await preview();
    await toConfirm();
    agreeAndRun(/aktar|hazırla/);
    await screen.findByText("Davetleri gönderin");
    expect(args("org_import_staff_sync")).toHaveLength(0);
    click(/daveti gönder/);
    await waitFor(() => expect(args("org_import_staff_sync")).toHaveLength(1));
  });
});

describe("refusals", () => {
  it("demo: everything up to the approval, then the demo message and no start", async () => {
    await open("care", "/console/import?kind=residents", { isDemo: true }, "owner", { isDemo: true });
    await give(["Dosya No;Sakin", "S-1;Örnek Çınar"]);
    await preview();
    await toConfirm();
    agreeAndRun(/1 sakini aktar/);
    expect(await screen.findByText("Demo kurumunda değişiklik kaydedilmez.")).not.toBeNull();
    expect(fake.state.tables.org_import_staff_drafts ?? []).toHaveLength(0);
    expect(args("org_import_apply")).toHaveLength(0);
  });

  it("without the data agreement no file can be chosen", async () => {
    await open("care", "/console/import?kind=residents", { blockedBy: "ORG_DPA_REQUIRED" });
    await screen.findByText(/veri işleme sözleşmesi/i);
    expect(document.querySelector('input[type="file"]')).toBeNull();
  });

  it("a file that is no list says so and stays on the step", async () => {
    await open("home", "/console/import?kind=patients");
    await waitFor(() => expect(document.querySelector('input[type="file"]')).not.toBeNull());
    fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [new File([new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])], "eski.xls")] } });
    await screen.findByRole("alert");
    expect(screen.queryByText("Sütunları eşleyin")).toBeNull();
  });
});

describe("after the import", () => {
  it("opens an earlier result without names from the file", async () => {
    await open("care", "/console/import", { recent: [recordRow()] });
    fireEvent.click(await screen.findByRole("button", { name: /^Sonucu aç/ }));
    await screen.findByText(/Aktarımdaki adlar ve değerler saklanmaz/);
    expect(within(screen.getByRole("table")).getByText(/Bu yatak dolu/)).not.toBeNull();
  });

  it("a home-care patient shows the organisation's own contacts", async () => {
    seedShape(fake, "home");
    seedImport(fake);
    fake.state.tables.org_patients = [homePatient("hc", "Hatice Yıldız")];
    fake.state.tables.org_patient_consents = [];
    fake.state.tables.org_patient_contacts = [{ id: "c1", org_patient_id: "p-hc", full_name: "Ada Yıldız", relation: "Eşi", phone: "+12025550105", is_primary: true }];
    await renderConsole("/console/patients/g-hc");
    await screen.findByText("Ada Yıldız");
    expect(screen.getByText(/SOS.ta aranmazlar/)).not.toBeNull();
  });
});
