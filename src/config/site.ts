/** Single place for site-wide constants. */

/** Empty until the app is live on the App Store; then the badge becomes a real link. */
export const APP_STORE_URL = "";

/** Empty until the app is live on Google Play; then the badge becomes a real link. */
export const GOOGLE_PLAY_URL = "";

export const SITE_URL = "https://premuri.app";

export const APPLE_EULA_URL = "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";

export const APPLE_SUBSCRIPTIONS_URL = "https://apps.apple.com/account/subscriptions";

/** Date shown on every legal page. */
export const LEGAL_UPDATED = "2026-12-26";

export const ROUTES = {
  home: "/",
  privacy: "/privacy",
  terms: "/terms",
  kvkk: "/kvkk",
  support: "/support",
  deleteAccount: "/delete-account",
  enterprise: "/enterprise",
} as const;

/** The page for organisations answers at its Turkish address too (also the SPA rewrite in render.yaml). */
export const ENTERPRISE_PATHS: readonly string[] = [ROUTES.enterprise, "/kurumsal"];

/** Addresses the stories once had. They are states of the home page now; these redirect there (here and in render.yaml). */
export const RETIRED_PATHS: readonly string[] = ["/hikaye", "/patient-care", "/personal-health", "/baby-care", "/cycle-and-pregnancy"];

export type RouteKey = keyof typeof ROUTES;
