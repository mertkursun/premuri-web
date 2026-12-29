export interface UserRow {
  userId: string;
  fullName: string | null;
  email: string | null;
  createdAt: string;
  lastSeenAt: string | null;
  tier: string;
  isAdmin: boolean;
  isDemo: boolean;
  isStaff: boolean;
}

export interface UserCursor { at: string; id: string }
/** `total` comes with the first page only. */
export interface UserPage { rows: UserRow[]; next: UserCursor | null; total: number | null }

export interface UserCard {
  userId: string;
  fullName: string | null;
  phone: string | null;
  language: string | null;
  timezone: string | null;
  createdAt: string;
  hasPush: boolean;
  isAdmin: boolean;
  isDemo: boolean;
  marketingConsent: boolean;
  aiCredits: number;
  device: { name: string; platform: string | null; lastSeenAt: string } | null;
  plan: { tier: string; source: string; productId: string | null; expiresAt: string | null; willRenew: boolean } | null;
  trialEndsAt: string | null;
  addons: { entitlement: string; isActive: boolean; expiresAt: string | null }[];
  groups: { role: string; plan: string }[];
  orgRoles: { role: string; status: string }[];
  account: { email: string | null; lastSignInAt: string | null; providers: string[]; isDemo: boolean } | null;
}

export interface DeletePreview {
  groupsDeleted: number;
  groupsTransferred: number;
  groupsLeft: number;
  blockers: string[];
  /** Said before the deletion, but it may go on. */
  warnings: string[];
  hasApple: boolean;
}

export const LANGUAGES = ["de", "en", "es", "fr", "it", "tr"];
export const CHANNELS = ["email", "in_app_support", "other"];

export const isStorePaid = (card: UserCard) =>
  card.plan !== null && card.plan.tier !== "free" && (card.plan.source === "app_store" || card.plan.source === "play_store");
