import { useQuery } from "@tanstack/react-query";
import { orThrow } from "../services/call";
import type { OrgError } from "../services/errors";
import { fetchVisitTaskMarks, fetchVisitTasks } from "../services/visitTasks";
import type { VisitTask, VisitTaskMarks } from "../types/homeGaps2";
import { keys } from "./queryKeys";

/** A patient's visit task template. Not retried: a facility resident answers NOT_FOUND, and that is an answer. */
export const useVisitTasks = (orgId: string, orgPatientId: string) =>
  useQuery<VisitTask[], OrgError>({ queryKey: keys.visitTasks(orgId, orgPatientId), queryFn: () => orThrow(fetchVisitTasks(orgPatientId)), retry: false });

/** What was marked in one visit; the read writes an audit row, so it never repeats by itself. */
export const useVisitTaskMarks = (orgId: string, visitId: string) =>
  useQuery<VisitTaskMarks, OrgError>({ queryKey: keys.visitTaskMarks(orgId, visitId), queryFn: () => orThrow(fetchVisitTaskMarks(visitId)), retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false, staleTime: Infinity });
