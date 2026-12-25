import { defineConfig } from "vitest/config";

/** Console unit tests, and the site's own (src/__tests__): the page for organisations and its request form. */
export default defineConfig({
  test: {
    environment: "jsdom",
    include: ["src/console/**/*.test.{ts,tsx}", "src/__tests__/**/*.test.{ts,tsx}"],
    restoreMocks: true,
    /* Above the 5 s a single wait may take (renderConsole). */
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
