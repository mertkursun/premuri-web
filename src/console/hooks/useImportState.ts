import { useQuery } from "@tanstack/react-query";
import { orThrow } from "../services/call";
import type { OrgError } from "../services/errors";
import { fetchImportState } from "../services/import";
import type { ImportState } from "../services/importContract";
import { keys } from "./queryKeys";

/** Whether this organisation may import a list, what is left unfinished, and the limits. Closed or unknown server: `isOpen` false. */
export const useImportState = (orgId: string) => useQuery<ImportState, OrgError>({ queryKey: keys.importState(orgId), queryFn: () => orThrow(fetchImportState(orgId)), enabled: orgId !== "" });
