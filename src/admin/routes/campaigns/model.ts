export const LANGUAGES = ["tr", "en", "de", "fr", "es", "it"] as const;
export type Language = (typeof LANGUAGES)[number];
export const REQUIRED_LANGUAGES: readonly Language[] = ["tr", "en"];
export const TITLE_MAX = 50;
export const BODY_MAX = 160;
export const PLANS = ["free", "plus", "pro"] as const;
export const PLATFORMS = ["ios", "android"] as const;

export interface Text {
  title: string;
  body: string;
}

export interface Draft {
  name: string;
  texts: Partial<Record<Language, Text>>;
  slot: "morning" | "evening";
  target: "none" | "invite";
  plans: string[];
  platforms: string[];
  minAccountDays: string;
  maxAccountDays: string;
  windowHours: string;
}

export type Status = "draft" | "approved" | "sending" | "done" | "cancelled" | "expired";

export interface Campaign {
  id: string;
  name: string;
  status: Status;
  texts: Draft["texts"];
  slot: Draft["slot"];
  target: Draft["target"];
  plans: string[];
  platforms: string[];
  minAccountDays: number;
  maxAccountDays: number | null;
  windowHours: number;
  revision: number;
  testedAt: string | null;
  audience: Preview | null;
  counts: { sent: number; failed: number; noToken: number; unknown: number };
  createdAt: string;
  approvedAt: string | null;
  expiresAt: string | null;
  finishedAt: string | null;
}

export interface CampaignList {
  rows: Campaign[];
  sending: { isEnabled: boolean; mode: string };
}

export interface Preview {
  eligible: number;
  accounts: number;
  noConsent: number;
  byLanguage: Record<string, number>;
  excluded: Record<string, number>;
}

export interface TestResult {
  sent: number;
  skipped: { userId: string; reason: string }[];
}

export const EMPTY_DRAFT: Draft = {
  name: "", texts: {}, slot: "morning", target: "none", plans: [], platforms: [],
  minAccountDays: "0", maxAccountDays: "", windowHours: "72",
};

export const draftOf = (campaign: Campaign): Draft => ({
  name: campaign.name,
  texts: campaign.texts,
  slot: campaign.slot,
  target: campaign.target,
  plans: campaign.plans,
  platforms: campaign.platforms,
  minAccountDays: String(campaign.minAccountDays),
  maxAccountDays: campaign.maxAccountDays === null ? "" : String(campaign.maxAccountDays),
  windowHours: String(campaign.windowHours),
});

const filled = (text: Text | undefined) => text !== undefined && text.title.trim() !== "" && text.body.trim() !== "";

/** An optional language left completely empty is not sent to the server. */
export function inputOf(draft: Draft, id: string | null) {
  const texts = Object.fromEntries(
    Object.entries(draft.texts).filter(([, text]) => text.title.trim() !== "" || text.body.trim() !== ""),
  );
  return {
    id,
    name: draft.name.trim(),
    texts,
    slot: draft.slot,
    target: draft.target,
    plans: draft.plans,
    platforms: draft.platforms,
    minAccountDays: Number(draft.minAccountDays),
    maxAccountDays: draft.maxAccountDays === "" ? null : Number(draft.maxAccountDays),
    windowHours: Number(draft.windowHours),
  };
}

const isWhole = (value: string, min: number, max: number) =>
  /^\d{1,4}$/.test(value) && Number(value) >= min && Number(value) <= max;

export const isSavable = (draft: Draft): boolean =>
  draft.name.trim() !== "" &&
  REQUIRED_LANGUAGES.every((language) => filled(draft.texts[language])) &&
  isWhole(draft.minAccountDays, 0, 3650) &&
  (draft.maxAccountDays === "" || isWhole(draft.maxAccountDays, 0, 3650)) &&
  isWhole(draft.windowHours, 1, 168);
