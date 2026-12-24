import { defineConfig } from "vitest/config";

/** Console unit tests only; the marketing site has no test suite. */
export default defineConfig({
  test: {
    environment: "jsdom",
    include: ["src/console/**/*.test.{ts,tsx}"],
    restoreMocks: true,
    /* Above the 5 s a single wait may take (renderConsole). */
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
