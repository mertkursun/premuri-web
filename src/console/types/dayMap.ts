/** Shapes of the day map (`apps/premuri/docs/CARE-HOME-API.md` §13.1). Coordinates live in memory only. */
export interface MapStop {
  shiftId: string;
  patientName: string;
  caregiverUserId: string | null;
  caregiverName: string | null;
  startsAt: string;
  endsAt: string;
  /** The order of the visit in the carer's day, from 1. */
  seq: number;
  lat: number;
  lng: number;
}
export interface DayMap { isLimited: boolean; day: string; timeZone: string; precisionM: number | null; isTruncated: boolean; withoutGeo: number; stops: MapStop[] }
export interface VisitMapState { isAllowed: boolean; isEnabled: boolean; canEdit: boolean; canView: boolean }
