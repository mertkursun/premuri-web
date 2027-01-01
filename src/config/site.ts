/** Single place for site-wide constants. */

/** Empty until the app is live on the App Store; then the badge becomes a real link. */
export const APP_STORE_URL = "";

/** Empty until the app is live on Google Play; then the badge becomes a real link. */
export const GOOGLE_PLAY_URL = "";

export const SITE_URL = "https://premuri.app";

/**
 * Google Analytics 4 measurement ID of premuri.app ("G-XXXXXXXXXX"). Empty: nothing is loaded and no consent bar is shown.
 * Analytics runs only on the marketing host and only after the visitor accepts (see src/analytics).
 */
export const GA_MEASUREMENT_ID = "G-H15YWVBHK7";

/**
 * Google Search Console verification token: only the `content` value of the "HTML tag" method. Empty: no tag is written.
 * The build writes it into the head of every public page (scripts/prerender.mjs).
 */
export const GOOGLE_SITE_VERIFICATION = "8GHrkVkNdA-nFO6GVha8qrWai8XJm4EsmzcZ9HNNTaM";

export const APPLE_EULA_URL = "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";

export const APPLE_SUBSCRIPTIONS_URL = "https://apps.apple.com/account/subscriptions";

/** Date shown on every legal page. */
export const LEGAL_UPDATED = "2027-01-01";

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
