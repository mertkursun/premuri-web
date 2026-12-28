/**
 * Writes the sample lists of the console's import wizard to public/samples/import (CONSOLE-IMPORT-PLAN I16).
 * Run by hand after a change: `node scripts/build-import-samples.mjs`. Every person is made up; the phone numbers are
 * from the range kept for fiction (+1 202 555 01xx). `importSamples.test.ts` reads the files back through the wizard.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { strToU8, zipSync } from "fflate";

const OUT = fileURLToPath(new URL("../public/samples/import/", import.meta.url));
const phone = (n) => `+1 202 555 ${String(100 + n).padStart(4, "0")}`;

const CONTACT_HEAD = {
  tr: ["1. Yakın Adı Soyadı", "1. Yakınlık", "1. Yakın Telefonu", "2. Yakın Adı Soyadı", "2. Yakınlık", "2. Yakın Telefonu"],
  en: ["Contact name 1", "Relationship 1", "Contact phone 1", "Contact name 2", "Relationship 2", "Contact phone 2"],
};
const beds = (unit, tail, rooms) => rooms.flatMap(([room, labels]) => labels.map((label) => [unit, ...tail, room, labels.length, label]));

const SAMPLES = {
  "structure-rest-home": {
    tr: { sheet: "Birim oda yatak", rows: [["Birim", "Birim Türü", "Oda", "Oda Kapasitesi", "Yatak"], ...beds("Zemin Kat", ["Kat"], [["Z01", ["A", "B"]], ["Z02", ["A"]]]), ...beds("1. Kat", ["Kat"], [["101", ["A", "B"]], ["102", ["A", "B"]]])] },
    en: { sheet: "Units rooms beds", rows: [["Unit", "Unit type", "Room", "Room capacity", "Bed"], ...beds("Ground floor", ["Floor"], [["G01", ["A", "B"]], ["G02", ["A"]]]), ...beds("First floor", ["Floor"], [["101", ["A", "B"]], ["102", ["A", "B"]]])] },
  },
  "structure-care-center": {
    tr: { sheet: "Birim oda yatak", rows: [["Birim", "Birim Türü", "Oda", "Oda Kapasitesi", "Yatak"], ...beds("A Blok", ["Blok"], [["101", ["1", "2", "3"]], ["102", ["1", "2"]]]), ...beds("Yoğun Bakım Servisi", ["Servis"], [["201", ["1", "2"]]])] },
    en: { sheet: "Units rooms beds", rows: [["Unit", "Unit type", "Room", "Room capacity", "Bed"], ...beds("Block A", ["Block"], [["101", ["1", "2", "3"]], ["102", ["1", "2"]]]), ...beds("High care ward", ["Ward"], [["201", ["1", "2"]]])] },
  },
  "structure-mixed": {
    tr: { sheet: "Birim oda yatak", rows: [["Birim", "Birim Türü", "Hizmet Türü", "Oda", "Oda Kapasitesi", "Yatak"], ...beds("1. Kat", ["Kat", "Huzurevi"], [["101", ["A", "B"]], ["102", ["A"]]]), ...beds("2. Kat", ["Kat", "Bakım"], [["201", ["A", "B"]]])] },
    en: { sheet: "Units rooms beds", rows: [["Unit", "Unit type", "Service type", "Room", "Room capacity", "Bed"], ...beds("First floor", ["Floor", "Residential"], [["101", ["A", "B"]], ["102", ["A"]]]), ...beds("Second floor", ["Floor", "Care"], [["201", ["A", "B"]]])] },
  },
  residents: {
    tr: { sheet: "Sakinler", rows: [["Dosya No", "Ad Soyad", "Doğum Yılı", "Cinsiyet", "Birim", "Oda", "Yatak", ...CONTACT_HEAD.tr],
      ["S-001", "Örnek Çınar", 1941, "Erkek", "1. Kat", "101", "A", "Deniz Çınar", "Kızı", phone(1), "Ege Çınar", "Torunu", phone(2)],
      ["S-002", "Örnek Işık", 1938, "Kadın", "1. Kat", "101", "B", "Umut Işık", "Oğlu", phone(3), "", "", ""],
      ["S-003", "Örnek Gülşen", 1945, "Kadın", "1. Kat", "102", "A", "Çağla Gülşen", "Yeğeni", phone(4), "", "", ""]] },
    en: { sheet: "Residents", rows: [["File no", "Full name", "Birth year", "Gender", "Unit", "Room", "Bed", ...CONTACT_HEAD.en],
      ["R-001", "Sample Ashworth", 1941, "Male", "First floor", "101", "A", "Dana Ashworth", "Daughter", phone(1), "Evan Ashworth", "Grandson", phone(2)],
      ["R-002", "Sample Birch", 1938, "Female", "First floor", "101", "B", "Hugo Birch", "Son", phone(3), "", "", ""],
      ["R-003", "Sample Clover", 1945, "Female", "First floor", "102", "A", "Cara Clover", "Niece", phone(4), "", "", ""]] },
  },
  patients: {
    tr: { sheet: "Hastalar", rows: [["Dosya No", "Ad Soyad", "Adres", "Bölge", ...CONTACT_HEAD.tr],
      ["H-001", "Örnek Yıldız", "Örnek Mahallesi, Deneme Sokak No: 1", "Kadıköy", "Ada Yıldız", "Eşi", phone(5), "", "", ""],
      ["H-002", "Örnek Şahin", "Örnek Mahallesi, Deneme Sokak No: 2", "Üsküdar", "Can Şahin", "Oğlu", phone(6), "Ela Şahin", "Gelini", phone(7)]] },
    en: { sheet: "Patients", rows: [["File no", "Full name", "Address", "Area", ...CONTACT_HEAD.en],
      ["P-001", "Sample Dale", "1 Example Street", "North", "Ada Dale", "Wife", phone(5), "", "", ""],
      ["P-002", "Sample Elm", "2 Example Street", "South", "Colin Elm", "Son", phone(6), "Ella Elm", "Daughter-in-law", phone(7)]] },
  },
  contacts: {
    tr: { sheet: "Yakınlar", rows: [["Dosya No", "Yakın Adı Soyadı", "Yakınlık", "Telefon", "Birincil"], ["S-001", "Deniz Çınar", "Kızı", phone(1), "Evet"], ["S-001", "Ege Çınar", "Torunu", phone(2), "Hayır"], ["S-002", "Umut Işık", "Oğlu", phone(3), "Evet"]] },
    en: { sheet: "Contacts", rows: [["File no", "Contact name", "Relationship", "Phone", "Primary"], ["R-001", "Dana Ashworth", "Daughter", phone(1), "Yes"], ["R-001", "Evan Ashworth", "Grandson", phone(2), "No"], ["R-002", "Hugo Birch", "Son", phone(3), "Yes"]] },
  },
  staff: {
    tr: { sheet: "Personel", rows: [["Ad Soyad", "E-posta", "Görev"], ["Örnek Bakıcı", "bakici@example.com", "Bakıcı"], ["Örnek Hemşire", "hemsire@example.com", "Hemşire"], ["Örnek Koordinatör", "koordinator@example.com", "Koordinatör"]] },
    en: { sheet: "Staff", rows: [["Full name", "Email", "Role"], ["Sample Carer", "carer@example.com", "Carer"], ["Sample Nurse", "nurse@example.com", "Nurse"], ["Sample Coordinator", "coordinator@example.com", "Coordinator"]] },
  },
};

const xml = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const OOXML = "http://schemas.openxmlformats.org";
const WIDTH = 22;

function xlsx({ sheet, rows }) {
  const cell = (value, column, row) => {
    const at = `${String.fromCharCode(65 + column)}${row}`;
    if (value === "") return "";
    return typeof value === "number" ? `<c r="${at}"><v>${value}</v></c>` : `<c r="${at}" t="inlineStr"${row === 1 ? ' s="1"' : ""}><is><t>${xml(value)}</t></is></c>`;
  };
  const lines = rows.map((row, index) => `<row r="${index + 1}">${row.map((value, column) => cell(value, column, index + 1)).join("")}</row>`).join("");
  const files = {
    "[Content_Types].xml": `<Types xmlns="${OOXML}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    "_rels/.rels": `<Relationships xmlns="${OOXML}/package/2006/relationships"><Relationship Id="rId1" Type="${OOXML}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<workbook xmlns="${OOXML}/spreadsheetml/2006/main" xmlns:r="${OOXML}/officeDocument/2006/relationships"><sheets><sheet name="${xml(sheet)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<Relationships xmlns="${OOXML}/package/2006/relationships"><Relationship Id="rId1" Type="${OOXML}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${OOXML}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": `<styleSheet xmlns="${OOXML}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`,
    "xl/worksheets/sheet1.xml": `<worksheet xmlns="${OOXML}/spreadsheetml/2006/main"><cols><col min="1" max="${rows[0].length}" width="${WIDTH}" customWidth="1"/></cols><sheetData>${lines}</sheetData></worksheet>`,
  };
  /* A fixed date: the same input gives the same file. */
  return zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(HEAD + text)])), { level: 9, mtime: new Date(2026, 0, 1) });
}

/** Turkish spreadsheets expect a semicolon, English ones a comma. */
function csv({ rows }, lang) {
  const separator = lang === "tr" ? ";" : ",";
  const quote = (value) => (/[";,\n]/.test(String(value)) ? `"${String(value).replace(/"/g, '""')}"` : String(value));
  return `\uFEFF${rows.map((row) => row.map(quote).join(separator)).join("\r\n")}\r\n`;
}

mkdirSync(OUT, { recursive: true });
for (const [name, languages] of Object.entries(SAMPLES)) {
  for (const [lang, sample] of Object.entries(languages)) {
    writeFileSync(`${OUT}${name}.${lang}.xlsx`, xlsx(sample));
    writeFileSync(`${OUT}${name}.${lang}.csv`, csv(sample, lang));
  }
}
