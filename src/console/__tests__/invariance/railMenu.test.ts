import { describe, expect, it } from "vitest";
import { canOpen, menuForRole } from "../../components/shell/menu";
import { PATHS } from "../../routes/paths";
import { CONSOLE_ROLES } from "../../types/org";

/** CH143: which rail items and pages each console role gets today. */
describe("rail menu per role", () => {
  it("shows the same items and opens the same pages", async () => {
    const pages = (Object.values(PATHS) as unknown[]).filter((path) => typeof path === "string") as string[];
    const out = CONSOLE_ROLES.map((role) => ({
      role,
      menu: menuForRole(role).map(({ id, labelKey, href, section }) => ({ id, labelKey, href, section })),
      canOpen: pages.filter((path) => canOpen(path, role)),
    }));
    await expect(`${JSON.stringify(out, null, 2)}\n`).toMatchFileSnapshot("./golden/railMenu.json");
  });
});
