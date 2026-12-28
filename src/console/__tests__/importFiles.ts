import { strToU8, zipSync, type Zippable } from "fflate";

/** Small workbooks built by hand, so that a test can also build the ones a spreadsheet program never would. */
export type CellSpec = string | number | null | { xml: string };
export interface SheetSpec { name: string; rows: readonly (readonly CellSpec[])[]; raw?: string; merges?: string }
const NS = "http://schemas.openxmlformats.org";
const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const column = (index: number): string => (index < 26 ? "" : String.fromCharCode(64 + Math.floor(index / 26))) + String.fromCharCode(65 + (index % 26));

/** Style 1 is a date. `{ xml }` is written as it stands, with `@` for the cell's address. */
export function workbook(sheets: readonly SheetSpec[], options: { is1904?: boolean; extra?: Zippable } = {}): Uint8Array {
  const texts: string[] = [];
  const cell = (value: CellSpec, address: string): string => {
    if (value === null) return "";
    if (typeof value === "number") return `<c r="${address}"><v>${value}</v></c>`;
    if (typeof value === "object") return value.xml.replace("@", address);
    texts.push(value);
    return `<c r="${address}" t="s"><v>${texts.length - 1}</v></c>`;
  };
  const parts = sheets.map((sheet) => sheet.raw ?? `<worksheet xmlns="${NS}/spreadsheetml/2006/main"><sheetData>${sheet.rows.map((row, y) => `<row r="${y + 1}">${row.map((value, x) => cell(value, `${column(x)}${y + 1}`)).join("")}</row>`).join("")}</sheetData>${sheet.merges ?? ""}</worksheet>`);
  const files: Record<string, string> = {
    "[Content_Types].xml": `<Types xmlns="${NS}/package/2006/content-types"/>`,
    "xl/workbook.xml": `<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><workbookPr${options.is1904 ? ' date1904="1"' : ""}/><sheets>${sheets.map((sheet, i) => `<sheet name="${escape(sheet.name)}" sheetId="${i + 1}" r:id="r${i + 1}"/>`).join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<Relationships xmlns="${NS}/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="r${i + 1}" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rs" Type="${NS}/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/><Relationship Id="rt" Type="${NS}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    "xl/sharedStrings.xml": `<sst xmlns="${NS}/spreadsheetml/2006/main">${texts.map((text) => `<si><t xml:space="preserve">${escape(text)}</t></si>`).join("")}</sst>`,
    "xl/styles.xml": `<styleSheet xmlns="${NS}/spreadsheetml/2006/main"><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="14" applyNumberFormat="1"/></cellXfs></styleSheet>`,
    ...Object.fromEntries(parts.map((xml, i) => [`xl/worksheets/sheet${i + 1}.xml`, xml])),
  };
  return zipSync({ ...Object.fromEntries(Object.entries(files).map(([name, xml]) => [name, strToU8(xml)])), ...options.extra });
}

/** Turkish text as Windows-1254 bytes: how an older Turkish Excel saves a CSV. */
const CP1254: Record<string, number> = { ğ: 0xf0, Ğ: 0xd0, ı: 0xfd, İ: 0xdd, ş: 0xfe, Ş: 0xde };
export const windows1254 = (text: string): Uint8Array => Uint8Array.from([...text], (char) => CP1254[char] ?? char.charCodeAt(0));
