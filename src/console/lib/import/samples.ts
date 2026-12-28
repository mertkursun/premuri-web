import type { ImportKind } from "../../services/importContract";
import type { FacilityKind } from "../../types/facility";

/** The sample lists of `public/samples/import`, written by `scripts/build-import-samples.mjs`. */
export type SampleFormat = "xlsx" | "csv";
export function sampleUrl(kind: ImportKind, facilityKind: FacilityKind | null, lang: "tr" | "en", format: SampleFormat): string {
  const name = kind === "structure" ? { rest_home: "structure-rest-home", care_center: "structure-care-center", mixed: "structure-mixed" }[facilityKind ?? "mixed"] : kind;
  return `/samples/import/${name}.${lang}.${format}`;
}
