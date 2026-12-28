import type { EnterpriseType } from "./enterprise";

/**
 * Which kinds of organisation the console demo can show today. While a kind is `false`, its page draws no way into the demo and asks
 * for a request instead; once all are `true`, the shared pages say "the console demo" rather than "the home-care demo".
 */
export const DEMO_READY: Readonly<Record<EnterpriseType, boolean>> = { homeCare: true, careHome: true, nursingHome: true };
