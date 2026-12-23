import { defineConfig } from "vitest/config";

/** Console unit tests only; the marketing site has no test suite. */
export default defineConfig({
  test: {
    environment: "jsdom",
    include: ["src/console/**/*.test.{ts,tsx}"],
    restoreMocks: true,
  },
});
