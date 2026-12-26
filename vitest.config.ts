import { defineConfig } from "vitest/config";

/** Console and referral invite page (public/i) tests; the marketing site has no test suite. */
export default defineConfig({
  test: {
    environment: "jsdom",
    include: ["src/console/**/*.test.{ts,tsx}", "src/referral/**/*.test.ts"],
    restoreMocks: true,
    /* Above the 5 s a single wait may take (renderConsole). */
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
