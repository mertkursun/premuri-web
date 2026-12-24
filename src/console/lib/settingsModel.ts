import type { OrgSettings, OrgSettingsPatch } from "../types/org";

/** The organization form (limits of the columns in 20270110000001). */
export interface OrgInfoDraft { name: string; legalName: string; email: string }
export type OrgInfoErrors = Partial<Record<keyof OrgInfoDraft, "length" | "email" | "emailNeeded">>;
const NAME = { min: 2, max: 120 } as const;
const LEGAL = { min: 2, max: 200 } as const;
const EMAIL_MAX = 254;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const toOrgInfo = (settings: OrgSettings): OrgInfoDraft => ({ name: settings.name, legalName: settings.legalName, email: settings.controllerEmail ?? "" });

export function orgInfoPatch(settings: OrgSettings, draft: OrgInfoDraft): OrgSettingsPatch {
  const before = toOrgInfo(settings);
  return {
    ...(draft.name.trim() === before.name ? {} : { name: draft.name.trim() }),
    ...(draft.legalName.trim() === before.legalName ? {} : { legal_name: draft.legalName.trim() }),
    ...(draft.email.trim() === before.email ? {} : { controller_contact_email: draft.email.trim() }),
  };
}

const fits = (text: string, limit: { min: number; max: number }): boolean => text.trim().length >= limit.min && text.trim().length <= limit.max;

export function checkOrgInfo(settings: OrgSettings, draft: OrgInfoDraft): OrgInfoErrors {
  const email = draft.email.trim();
  return {
    ...(fits(draft.name, NAME) ? {} : { name: "length" as const }),
    ...(fits(draft.legalName, LEGAL) ? {} : { legalName: "length" as const }),
    ...(email === "" ? (settings.controllerEmail ? { email: "emailNeeded" as const } : {}) : EMAIL.test(email) && email.length <= EMAIL_MAX ? {} : { email: "email" as const }),
  };
}

/** Every zone the browser knows; the stored one is always offered. */
export function timeZones(current: string): string[] {
  const all = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  return [...new Set([...all, current])].sort((a, b) => a.localeCompare(b));
}
