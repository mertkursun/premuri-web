// @vitest-environment node
import { strToU8, zipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";
import { readTable, readText } from "../lib/import/readTable";
import { parseFile, parsePaste, type ParseReply } from "../lib/import/parseFile";
import { unpackSafely } from "../lib/import/zipGuard";
import { workbook, windows1254, type CellSpec } from "./importFiles";

const LIST = [["Dosya No", "Ad Soyad", "Doğum Tarihi"], ["42", "İsmail Işık", "1941-03-12"], ["43", "Şükrü Çağlayan", null]] as const;
const CSV = "Dosya No;Ad Soyad;Doğum Tarihi\r\n42;İsmail Işık;1941-03-12\r\n43;Şükrü Çağlayan;\r\n";
const rowsOf = async (bytes: Uint8Array) => (await readTable(bytes))[0]?.rows;
const plain = LIST.map((row) => row.slice(0, row.findLastIndex((cell) => cell !== null) + 1));
const date = (serial: number): CellSpec => ({ xml: `<c r="@" s="1"><v>${serial}</v></c>` });

describe("one table, whatever the file", () => {
  it("reads xlsx, UTF-8, Windows-1254, UTF-16 and pasted cells to the same rows", async () => {
    const xlsx = workbook([{ name: "Sakinler", rows: [LIST[0], [42, "İsmail Işık", date(15047)], [43, "Şükrü Çağlayan", null]] }]);
    const utf16 = new Uint8Array([0xff, 0xfe, ...new Uint8Array(Uint16Array.from([...CSV.replaceAll(";", "\t")], (c) => c.charCodeAt(0)).buffer)]);
    expect(await rowsOf(xlsx)).toEqual(plain);
    expect(await rowsOf(strToU8(`\uFEFF${CSV}`))).toEqual(plain);
    expect(await rowsOf(windows1254(CSV))).toEqual(plain);
    expect(await rowsOf(utf16)).toEqual(plain);
    expect(readText(CSV.replaceAll(";", "\t"))[0]?.rows).toEqual(plain);
  });

  it("finds the delimiter although addresses hold commas, and follows Excel's sep= line", () => {
    expect(readText("Ad;Adres\nAyşe;Örnek Mah., No: 1, Kat 2\nAli;Deneme Sok., No: 3")[0]?.rows[1]).toEqual(["Ayşe", "Örnek Mah., No: 1, Kat 2"]);
    expect(readText("Name,Address\nAda,\"1 Example St, North\"")[0]?.rows[1]).toEqual(["Ada", "1 Example St, North"]);
    expect(readText("sep=|\nAd|Oda\nAli|101")[0]?.rows).toEqual([[], ["Ad", "Oda"], ["Ali", "101"]]);
  });

  it("keeps quotes and line breaks inside a cell, and the row numbers of blank lines", () => {
    expect(readText('Ad;Adres\n\n"Ali ""Reis""";"Sokak 1\nKat 2"\n')[0]?.rows).toEqual([["Ad", "Adres"], [], ['Ali "Reis"', "Sokak 1 Kat 2"]]);
  });

  it("reads dates of both calendars, numbers, yes/no cells and Excel's error values", async () => {
    const row: CellSpec[] = [date(15047), 101, 5321234567, { xml: '<c r="@" t="b"><v>1</v></c>' }, { xml: '<c r="@" t="e"><v>#N/A</v></c>' }, "#YOK", "son"];
    expect(await rowsOf(workbook([{ name: "a", rows: [row] }]))).toEqual([["1941-03-12", "101", "5321234567", "true", null, null, "son"]]);
    expect(await rowsOf(workbook([{ name: "a", rows: [[date(15047 - 1462)]] }], { is1904: true }))).toEqual([["1941-03-12"]]);
  });

  it("never runs a formula: the saved value counts, and formula text stays text", async () => {
    const formula: CellSpec = { xml: '<c r="@" t="str"><f>HYPERLINK("http://example.com","x")</f><v>görünen</v></c>' };
    expect(await rowsOf(workbook([{ name: "a", rows: [[formula, "=1+1"]] }]))).toEqual([["görünen", "=1+1"]]);
    expect(readText("Ad;Tel\n=2+5;'+90 532 123 45 67")[0]?.rows[1]).toEqual(["=2+5", "+90 532 123 45 67"]);
  });
});

describe("limits and hostile files", () => {
  const code = (bytes: Uint8Array) => readTable(bytes).then(() => "read", (error: { code: string }) => error.code);
  const people = (count: number) => Array.from({ length: count }, (_, i) => [`Kişi ${i}`, i]);

  it("names the reason", async () => {
    expect(await code(new Uint8Array())).toBe("FILE_EMPTY");
    expect(await code(strToU8(" \n ;; \n"))).toBe("FILE_EMPTY");
    expect(await code(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 1, 2]))).toBe("FILE_OLD_FORMAT");
    expect(await code(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0]))).toBe("FILE_TYPE");
    expect(await code(zipSync({ "word/document.xml": strToU8("<a/>") }))).toBe("FILE_TYPE");
    expect(await code(workbook([{ name: "a", rows: [["x"]] }]).slice(0, 700))).toMatch(/FILE_(UNREADABLE|TYPE)/);
    expect(await code(workbook([{ name: "a", rows: [], raw: "<worksheet><sheetData><row r='1'><c r='A1'><v>1</w" }]))).toBe("FILE_UNREADABLE");
    expect(await code(workbook(Array.from({ length: 21 }, (_, i) => ({ name: `s${i}`, rows: [["x"]] }))))).toBe("FILE_TOO_MANY_SHEETS");
    expect(await code(workbook([{ name: "a", rows: [Array.from({ length: 61 }, (_, i) => `c${i}`)] }]))).toBe("FILE_TOO_MANY_COLUMNS");
    expect(await code(workbook([{ name: "a", rows: people(2600) }]))).toBe("FILE_TOO_MANY_ROWS");
    expect(await code(strToU8(people(2600).map((row) => row.join(";")).join("\n")))).toBe("FILE_TOO_MANY_ROWS");
  });

  it("takes 2,000 people under a header, and says how many rows there are when it is more", async () => {
    expect(await rowsOf(workbook([{ name: "a", rows: [["Ad", "No"], ...people(2000)] }]))).toHaveLength(2001);
    await expect(readTable(workbook([{ name: "a", rows: people(3000) }]))).rejects.toMatchObject({ count: 3000 });
  });

  it("keeps the usable sheets when another one is too long", async () => {
    const sheets = await readTable(workbook([{ name: "Arşiv", rows: people(3000) }, { name: "Liste", rows: [["Ad"], ["Ali"]] }, { name: "Boş", rows: [] }]));
    expect(sheets.map(({ name, issue, rows }) => [name, issue, rows.length])).toEqual([["Arşiv", "FILE_TOO_MANY_ROWS", 0], ["Liste", null, 2]]);
  });

  it("is not fooled by formatting drawn down to the last row and out to the last column", async () => {
    const raw = '<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Ad</t></is></c><c r="XFD1" s="1"/></row><row r="2"><c r="A2" t="inlineStr"><is><t>Ali</t></is></c></row><row r="1048576" ht="15"><c r="A1048576" s="1"/></row></sheetData></worksheet>';
    expect(await rowsOf(workbook([{ name: "a", rows: [], raw }]))).toEqual([["Ad"], ["Ali"]]);
    expect(await code(workbook([{ name: "a", rows: [], raw: raw.replace('<c r="A1048576" s="1"/>', '<c r="A1048576"><v>1</v></c>') }]))).toBe("FILE_TOO_MANY_ROWS");
  });

  it("stops a zip bomb by what really comes out, long before it is unpacked", () => {
    const bomb = zipSync({ "xl/worksheets/sheet1.xml": new Uint8Array(200 * 1024 * 1024) }, { level: 9 });
    /* The size written in the file is a lie; it is never asked. */
    const lying = bomb.slice();
    new DataView(lying.buffer).setUint32(22, 10, true);
    const before = process.memoryUsage().arrayBuffers;
    expect(() => unpackSafely(lying)).toThrow("FILE_UNPACKED_TOO_LARGE");
    expect(process.memoryUsage().arrayBuffers - before).toBeLessThan(60 * 1024 * 1024);
    expect(() => unpackSafely(zipSync(Object.fromEntries(Array.from({ length: 201 }, (_, i) => [`xl/media/${i}.png`, strToU8("x")]))))).toThrow("FILE_UNPACKED_TOO_LARGE");
  });

  it("refuses XML with a document type or entities, and never unpacks what it does not need", async () => {
    expect(await code(workbook([{ name: "a", rows: [], raw: '<!DOCTYPE x [<!ENTITY a "aaaa">]><worksheet><sheetData/></worksheet>' }]))).toBe("FILE_UNSAFE");
    expect(await rowsOf(workbook([{ name: "a", rows: [["Ad"]] }], { extra: { "xl/vbaProject.bin": new Uint8Array(9), "xl/media/a.png": new Uint8Array(80 * 1024 * 1024) } }))).toEqual([["Ad"]]);
  });
});

describe("the page's side", () => {
  const worker = (reply?: ParseReply) => {
    const made = { onmessage: null as Worker["onmessage"], onerror: null as Worker["onerror"], terminate: vi.fn(), postMessage: vi.fn() };
    made.postMessage.mockImplementation(() => reply && made.onmessage?.call(null as never, { data: reply } as MessageEvent));
    return made;
  };

  it("looks at the size before a worker exists, and closes the worker after the answer", async () => {
    const make = vi.fn(() => worker({ ok: true, sheets: [] }));
    expect(await parseFile(new Blob([new Uint8Array(5 * 1024 * 1024 + 1)]), make)).toMatchObject({ ok: false, code: "FILE_TOO_LARGE" });
    expect(make).not.toHaveBeenCalled();
    expect(await parsePaste("Ad\nAli", make)).toMatchObject({ ok: true });
    expect(make.mock.results[0]?.value.terminate).toHaveBeenCalledOnce();
  });

  it("gives up on a worker that does not answer", async () => {
    const silent = worker();
    expect(await parsePaste("Ad", () => silent, 5)).toEqual({ ok: false, code: "FILE_TIMEOUT" });
    expect(silent.terminate).toHaveBeenCalledOnce();
    expect(await parsePaste("Ad", () => { throw new Error("blocked"); })).toEqual({ ok: false, code: "FILE_UNREADABLE" });
  });
});
