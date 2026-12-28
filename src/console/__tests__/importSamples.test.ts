// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { findHeaderRow, mapColumns, mappingIssues } from "../lib/import/mapColumns";
import { readTable } from "../lib/import/readTable";
import { sampleUrl } from "../lib/import/samples";
import { prepareRows } from "../lib/import/validateRow";
import { IMPORT_KINDS } from "../services/importContract";
import { FACILITY_KINDS } from "../types/facility";
import { HOME } from "./importRows";

const CASES = IMPORT_KINDS.flatMap((kind) => (["tr", "en"] as const).flatMap((lang) => (["xlsx", "csv"] as const).flatMap((format) =>
  (kind === "structure" ? FACILITY_KINDS : [null]).map((facilityKind) => ({ kind, facilityKind, url: sampleUrl(kind, facilityKind, lang, format) })))));

describe("sample files", () => {
  it.each(CASES)("$url goes through without a question, a warning or an error", async ({ kind, facilityKind, url }) => {
    const [sheet] = await readTable(new Uint8Array(readFileSync(`public${url}`)));
    const rows = sheet?.rows ?? [];
    expect(findHeaderRow(kind, rows)).toBe(0);
    const columns = mapColumns(kind, rows, 0);
    expect(columns.every((column) => column.state === "exact")).toBe(true);
    expect(mappingIssues(kind, columns)).toEqual([]);
    const prepared = prepareRows({ kind, rows, headerRow: 0, columns, edits: {}, context: { ...HOME, facilityKind: facilityKind ?? "rest_home" } });
    expect(prepared).toHaveLength(rows.length - 1);
    expect(prepared.filter((row) => row.status !== "ready" || row.warnings.length > 0)).toEqual([]);
  });

  it("covers every file in the folder", () => {
    expect(readdirSync("public/samples/import").map((name) => `/samples/import/${name}`).sort()).toEqual(CASES.map((item) => item.url).sort());
  });
});
