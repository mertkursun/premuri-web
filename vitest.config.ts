import { defineConfig } from "vitest/config";

/** Console tests, the site's own (src/__tests__: organisations page, request form) and the referral invite page (public/i). */
export default defineConfig({
  test: {
    environment: "jsdom",
    include: ["src/console/**/*.test.{ts,tsx}", "src/admin/**/*.test.{ts,tsx}", "src/__tests__/**/*.test.{ts,tsx}", "src/referral/**/*.test.ts"],
    restoreMocks: true,
    /* Above the 5 s a single wait may take (renderConsole). */
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
