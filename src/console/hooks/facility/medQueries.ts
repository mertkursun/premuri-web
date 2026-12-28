import { keepPreviousData, useInfiniteQuery, useQuery, type InfiniteData } from "@tanstack/react-query";
import { orThrow } from "../../services/call";
import type { OrgError } from "../../services/errors";
import { fetchControlledBook, fetchControlledMeds } from "../../services/facility/controlled";
import { fetchControlledPrn } from "../../services/facility/controlledPrn";
import { fetchHandover, fetchMar, fetchWristbands } from "../../services/facility/medReads";
import { fetchMedOrders, type OrdersQuery } from "../../services/facility/orders";
import { fetchRoundStatus } from "../../services/facility/roundStatus";
import type { ControlledBookPage, ControlledMedList, ControlledPrnList, Handover, Mar, MedOrdersPage, WristbandList } from "../../types/facilityMeds";
import type { RoundStatus } from "../../types/facilityRounds";
import { facilityKeys as keys } from "./keys";

/**
 * Faz B reads. Each call writes one audit row on the server (CARE-HOME-API §11.11): once per mount and per change of
 * what is asked, never on focus, on reconnect or on a timer; the user refreshes with the button of the page.
 */
const AUDITED = { retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false, staleTime: Infinity } as const;

export const useMedOrders = (orgId: string, facilityId: string, query: OrdersQuery) =>
  useQuery<MedOrdersPage, OrgError>({
    queryKey: keys.medOrders(orgId, facilityId, query.unitId, query.orgPatientId, query.filter, query.offset),
    queryFn: () => orThrow(fetchMedOrders(facilityId, query)),
    placeholderData: keepPreviousData,
    ...AUDITED,
  });
export const useControlledMeds = (orgId: string, facilityId: string, unitId: string | null) =>
  useQuery<ControlledMedList, OrgError>({ queryKey: keys.controlledMeds(orgId, facilityId, unitId), queryFn: () => orThrow(fetchControlledMeds(facilityId, unitId)), ...AUDITED });
export const useControlledPrn = (orgId: string, facilityId: string, unitId: string | null) =>
  useQuery<ControlledPrnList, OrgError>({ queryKey: keys.controlledPrn(orgId, facilityId, unitId), queryFn: () => orThrow(fetchControlledPrn(facilityId, unitId)), ...AUDITED });
/** One medication's book, newest first; the next page is asked with the `nextBeforeId` of the last one. */
export const useControlledBook = (orgId: string, medicationId: string) =>
  useInfiniteQuery<ControlledBookPage, OrgError, InfiniteData<ControlledBookPage, number | null>, readonly unknown[], number | null>({
    queryKey: keys.controlledBook(orgId, medicationId),
    queryFn: ({ pageParam }) => orThrow(fetchControlledBook(medicationId, pageParam)),
    initialPageParam: null,
    getNextPageParam: (last) => last.nextBeforeId ?? undefined,
    ...AUDITED,
  });
export const useMar = (orgId: string, orgPatientId: string | null, from: string, to: string, isEnabled: boolean) =>
  useQuery<Mar, OrgError>({ queryKey: keys.mar(orgId, orgPatientId ?? "", from, to), queryFn: () => orThrow(fetchMar(orgPatientId ?? "", from, to)), enabled: isEnabled && orgPatientId !== null, ...AUDITED });
/** Counts per unit and round of one day; `day` null asks for the facility's today. */
export const useRoundStatus = (orgId: string, facilityId: string, unitId: string | null, day: string | null) =>
  useQuery<RoundStatus, OrgError>({ queryKey: keys.roundStatus(orgId, facilityId, unitId, day), queryFn: () => orThrow(fetchRoundStatus(facilityId, unitId, day)), ...AUDITED });
export const useWristbands = (orgId: string, facilityId: string, unitId: string | null) =>
  useQuery<WristbandList, OrgError>({ queryKey: keys.wristbands(orgId, facilityId, unitId), queryFn: () => orThrow(fetchWristbands(facilityId, unitId)), ...AUDITED });
/** No audit row, but still no timer: the console is not the handover screen of a shift. */
export const useHandover = (orgId: string, unitId: string | null) =>
  useQuery<Handover, OrgError>({ queryKey: keys.handover(orgId, unitId ?? ""), queryFn: () => orThrow(fetchHandover(unitId ?? "")), enabled: unitId !== null, ...AUDITED });
