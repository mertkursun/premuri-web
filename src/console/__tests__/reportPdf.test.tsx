// @vitest-environment node
import { Font, renderToBuffer } from "@react-pdf/renderer";
import { describe, expect, it } from "vitest";
import regular from "../reports/fonts/Inter-Regular.ttf?inline";
import semiBold from "../reports/fonts/Inter-SemiBold.ttf?inline";
import { OrgSummaryPdf } from "../reports/OrgSummaryPdf";
import { PatientMonthlyPdf } from "../reports/PatientMonthlyPdf";
import { FONT } from "../reports/theme";

/** The shipped files as data URLs. */
const FONTS = [regular, semiBold];
Font.register({ family: FONT, fonts: [{ src: regular, fontWeight: 400 }, { src: semiBold, fontWeight: 600 }] });
const common = { orgName: "Sarmaşık Evde Bakım", title: "Durum raporu", note: "Kaçırıldı bir tahmindir.", footer: "Premuri", locale: "tr" };
const asText = (bytes: Uint8Array) => new TextDecoder("latin1").decode(bytes);

/** Character codes covered by a font's format 4 cmap table. */
function covers(dataUrl: string, text: string): boolean {
  const bytes = Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(",") + 1)), (char) => char.charCodeAt(0));
  const data = new DataView(bytes.buffer);
  const records = Array.from({ length: data.getUint16(4) }, (_, i) => 12 + i * 16);
  const cmap = data.getUint32((records.find((at) => asText(bytes.subarray(at, at + 4)) === "cmap") ?? 0) + 8);
  const subtables = Array.from({ length: data.getUint16(cmap + 2) }, (_, i) => cmap + data.getUint32(cmap + 8 + i * 8));
  const table = subtables.find((at) => data.getUint16(at) === 4);
  if (table === undefined) return false;
  const size = data.getUint16(table + 6);
  const ranges = Array.from({ length: size / 2 }, (_, i) => ({ end: data.getUint16(table + 14 + i * 2), start: data.getUint16(table + 16 + size + i * 2) }));
  return [...text].every((char) => ranges.some(({ start, end }) => char.charCodeAt(0) >= start && char.charCodeAt(0) <= end));
}

describe("report PDFs", () => {
  it("embeds a font that has every Turkish letter", () => {
    for (const file of FONTS) expect(covers(file, "çğıöşüÇĞİÖŞÜâîû–·“”")).toBe(true);
    expect(covers(regular, "漢")).toBe(false);
  });

  it("makes the patient report", async () => {
    const pdf = asText(await renderToBuffer(<PatientMonthlyPdf {...common} patient="Hatice Yıldırım" meta="Kasım 2026" groups={[{ id: "doses", title: "Dozlar", facts: [{ id: "missed", label: "Kaçırıldı (tahmini)", value: "5" }] }]} />));
    expect(pdf.startsWith("%PDF-")).toBe(true);
    expect(pdf).toMatch(/\/FontFile2/);
    expect(pdf).toMatch(/Inter-Regular/);
    expect(pdf).toMatch(/\/Lang \(tr\)/);
  });

  it("puts the logo in the header only when the organization has one", async () => {
    /* A 1 × 1 PNG with transparency: the picture and its mask are both image objects. */
    const logoUrl = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
    const patient = { ...common, patient: "Hatice Yıldırım", meta: "Kasım 2026", groups: [] };
    const summary = { ...common, meta: "Kasım 2026 · 1 hasta", header: ["Hasta"], lines: [["Şükrü Öztürk"]] };
    const images = (bytes: Uint8Array) => (asText(bytes).match(/\/Subtype \/Image\b/g) ?? []).length;
    expect(images(await renderToBuffer(<PatientMonthlyPdf {...patient} logoUrl={logoUrl} />))).toBeGreaterThan(0);
    expect(images(await renderToBuffer(<OrgSummaryPdf {...summary} logoUrl={logoUrl} />))).toBeGreaterThan(0);
    expect(images(await renderToBuffer(<PatientMonthlyPdf {...patient} />))).toBe(0);
    expect(images(await renderToBuffer(<PatientMonthlyPdf {...patient} logoUrl={null} />))).toBe(0);
    expect(images(await renderToBuffer(<OrgSummaryPdf {...summary} />))).toBe(0);
  });

  it("breaks a long organization summary over pages", async () => {
    const lines = Array.from({ length: 80 }, (_, i) => [`Şükrü Öztürk ${i}`, "SE-1", "180"]);
    const pdf = asText(await renderToBuffer(<OrgSummaryPdf {...common} meta="Kasım 2026 · 80 hasta" header={["Hasta", "Kurum no", "Planlanan"]} lines={lines} />));
    expect((pdf.match(/\/Type \/Page\b/g) ?? []).length).toBeGreaterThan(1);
  });
});
